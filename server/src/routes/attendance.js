import { Router } from 'express';
import { Attendance, Session, Student, STATUSES, isDate, logActivity, classLabel, normGrade, normSection } from '../models.js';
import { auth } from '../middleware.js';

const r = Router();
r.use(auth);

// Existing marks for one session on one date (used to load/edit a register)
r.get('/sheet', async (req, res) => {
  const { session, date } = req.query;
  if (!isDate(date)) return res.status(400).json({ message: 'Invalid date' });
  const recs = await Attendance.find({ session, date }).lean();
  const records = {};
  recs.forEach((x) => { records[x.student] = { status: x.status, note: x.note || '' }; });
  res.json({ records });
});

// Idempotent upsert - safe to retry, safe for offline sync (newest device time wins)
r.post('/bulk', async (req, res) => {
  const { sessionId, date, records = [], clientTime = Date.now() } = req.body;
  if (!isDate(date)) return res.status(400).json({ message: 'Invalid date' });
  const session = await Session.findById(sessionId).lean();
  if (!session) return res.status(404).json({ message: 'Session no longer exists' });
  const list = (Array.isArray(records) ? records : []).filter((x) => STATUSES.includes(x.status)).slice(0, 2000);
  const valid = new Set((await Student.find({ _id: { $in: list.map((x) => x.student) } }).select('_id').lean()).map((s) => String(s._id)));
  const current = await Attendance.find({ session: sessionId, date }).select('student clientTime').lean();
  const known = new Map(current.map((x) => [String(x.student), x.clientTime || 0]));
  const todo = list.filter((x) => valid.has(String(x.student)) && (!known.has(String(x.student)) || known.get(String(x.student)) <= clientTime));
  if (todo.length) {
    await Attendance.bulkWrite(todo.map((x) => ({
      updateOne: {
        filter: { session: sessionId, date, student: x.student },
        update: { $set: { status: x.status, note: String(x.note || '').slice(0, 300), markedBy: req.user.id, clientTime } },
        upsert: true,
      },
    })));
    await logActivity(req.user, `Saved attendance: ${classLabel(session.grade, session.section)} ${session.subject} (${date})`);
  }
  res.json({ saved: todo.length, skipped: list.length - todo.length });
});

// Records view (admin panel) with filters
r.get('/', async (req, res) => {
  const { from, to, status, grade, section } = req.query;
  const q = {};
  if (isDate(from) || isDate(to)) q.date = { ...(isDate(from) && { $gte: from }), ...(isDate(to) && { $lte: to }) };
  if (STATUSES.includes(status)) q.status = status;
  const recs = await Attendance.find(q).sort({ date: -1, updatedAt: -1 }).limit(1500)
    .populate('student', 'studentId name grade section').populate('session', 'subject type startTime grade section').lean();
  const g = grade && normGrade(grade), s = section && normSection(section);
  res.json(recs.filter((x) => x.student && x.session && (!g || x.student.grade === g) && (!s || x.student.section === s)));
});

r.put('/:id', async (req, res) => {
  const patch = { clientTime: Date.now(), markedBy: req.user.id };
  if (STATUSES.includes(req.body.status)) patch.status = req.body.status;
  if (typeof req.body.note === 'string') patch.note = req.body.note.slice(0, 300);
  const doc = await Attendance.findByIdAndUpdate(req.params.id, patch, { new: true });
  if (!doc) return res.status(404).json({ message: 'Record not found' });
  await logActivity(req.user, `Edited an attendance record (${doc.date})`);
  res.json(doc);
});

r.delete('/:id', async (req, res) => { await Attendance.findByIdAndDelete(req.params.id); res.json({ ok: true }); });

export default r;
