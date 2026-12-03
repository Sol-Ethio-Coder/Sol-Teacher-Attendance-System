import { Router } from 'express';
import { Attendance, Student, Session, Activity, isDate, dowOf, addDays, normGrade, normSection, classLabel } from '../models.js';
import { auth } from '../middleware.js';

const r = Router();
r.use(auth);
const zero = () => ({ present: 0, absent: 0, late: 0, excused: 0 });
// Attendance rate = (present + late) / (all marks except excused)
const rate = (c) => { const d = c.present + c.absent + c.late; return d ? Math.round(((c.present + c.late) / d) * 1000) / 10 : 100; };

r.get('/dashboard', async (req, res) => {
  const date = isDate(req.query.date) ? req.query.date : new Date().toISOString().slice(0, 10);
  const dow = dowOf(date);
  const [totalStudents, classes, sessions, recent] = await Promise.all([
    Student.countDocuments(),
    Student.aggregate([{ $group: { _id: { g: '$grade', s: '$section' }, n: { $sum: 1 } } }]),
    Session.find().lean(),
    Activity.find().sort({ createdAt: -1 }).limit(8).lean(),
  ]);
  const size = Object.fromEntries(classes.map((c) => [`${c._id.g}|${c._id.s}`, c.n]));
  const from = addDays(date, -6);
  const recs = await Attendance.find({ date: { $gte: from, $lte: date } }).select('session date status').lean();

  const trend = Array.from({ length: 7 }, (_, i) => ({ date: addDays(from, i), ...zero() }));
  const today = zero(); const perSession = {};
  for (const x of recs) {
    trend.find((t) => t.date === x.date)[x.status]++;
    if (x.date === date) { today[x.status]++; perSession[x.session] = (perSession[x.session] || 0) + 1; }
  }
  const todaySessions = sessions
    .filter((s) => (s.date ? s.date === date : s.dayOfWeek === dow))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .map((s) => ({ ...s, size: size[`${s.grade}|${s.section}`] || 0, marked: perSession[s._id] || 0 }));

  res.json({
    totalStudents, totalClasses: classes.length, totalSessions: sessions.length,
    today, todayRate: rate(today), todaySessions, trend, recent,
  });
});

// One-call download for offline use: students, schedule and recent attendance (compact rows)
r.get('/sync', async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days) || 180, 7), 400);
  const from = addDays(new Date().toISOString().slice(0, 10), -days);
  const [students, sessions, recs] = await Promise.all([
    Student.find().sort({ grade: 1, section: 1, name: 1 }).collation({ locale: 'en', numericOrdering: true }).lean(),
    Session.find().sort({ dayOfWeek: 1, startTime: 1 }).lean(),
    Attendance.find({ date: { $gte: from } }).select('session student date status note').limit(80000).lean(),
  ]);
  res.json({
    serverTime: Date.now(), from, students, sessions,
    records: recs.map((x) => [String(x.session), x.date, String(x.student), x.status, x.note || '']),
  });
});

r.get('/reports', async (req, res) => {
  const { from, to, grade, section, type } = req.query;
  if (!isDate(from) || !isDate(to) || from > to) return res.status(400).json({ message: 'Choose a valid date range' });
  const recs = await Attendance.find({ date: { $gte: from, $lte: to } })
    .populate('student', 'studentId name grade section').populate('session', 'type subject').lean();
  const g = grade && normGrade(grade), s = section && normSection(section);
  const rows = recs.filter((x) => x.student && x.session &&
    (!g || x.student.grade === g) && (!s || x.student.section === s) && (!type || type === 'all' || x.session.type === type));

  const total = zero(), byStudent = new Map(), byDate = new Map(), records = [];
  for (const x of rows) {
    total[x.status]++;
    const st = x.student;
    if (!byStudent.has(String(st._id))) byStudent.set(String(st._id), { studentId: st.studentId, name: st.name, grade: st.grade, section: st.section, ...zero() });
    byStudent.get(String(st._id))[x.status]++;
    if (!byDate.has(x.date)) byDate.set(x.date, { date: x.date, ...zero() });
    byDate.get(x.date)[x.status]++;
    records.push({ date: x.date, className: classLabel(st.grade, st.section), subject: x.session.subject, type: x.session.type, studentId: st.studentId, name: st.name, status: x.status, note: x.note || '' });
  }
  const students = [...byStudent.values()].map((v) => ({ ...v, total: v.present + v.absent + v.late + v.excused, rate: rate(v) }))
    .sort((a, b) => a.grade.localeCompare(b.grade, 'en', { numeric: true }) || a.section.localeCompare(b.section) || a.name.localeCompare(b.name));
  records.sort((a, b) => a.date.localeCompare(b.date) || a.className.localeCompare(b.className) || a.name.localeCompare(b.name));

  res.json({
    from, to,
    summary: { ...total, total: rows.length, rate: rate(total), students: students.length, days: byDate.size },
    byStudent: students,
    byDate: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
    records,
  });
});

export default r;
