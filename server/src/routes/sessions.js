import { Router } from 'express';
import { Session, Attendance, logActivity, normGrade, normSection, isDate, dowOf, classLabel } from '../models.js';
import { auth } from '../middleware.js';

const r = Router();
r.use(auth);
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function parse(b = {}) {
  const s = {
    type: b.type === 'ict_lab' ? 'ict_lab' : 'classroom',
    grade: normGrade(b.grade), section: normSection(b.section),
    subject: String(b.subject || '').trim(), location: String(b.location || '').trim(),
    startTime: String(b.startTime || ''), endTime: String(b.endTime || ''),
    dayOfWeek: Number(b.dayOfWeek), date: '',
  };
  if (b.date) { if (!isDate(b.date)) return { error: 'Invalid date' }; s.date = b.date; s.dayOfWeek = dowOf(b.date); }
  if (!s.grade || !s.section) return { error: 'Choose a class' };
  if (!s.subject) return { error: 'Subject is required' };
  if (!s.location) return { error: 'Location is required' };
  if (!(s.dayOfWeek >= 1 && s.dayOfWeek <= 5)) return { error: 'Sessions run Monday to Friday' };
  if (!TIME.test(s.startTime) || !TIME.test(s.endTime) || s.startTime >= s.endTime) return { error: 'Enter a valid start and end time' };
  return { data: s };
}

r.get('/', async (_req, res) => res.json(await Session.find().sort({ dayOfWeek: 1, startTime: 1 }).lean()));

r.post('/', async (req, res) => {
  const { data, error } = parse(req.body);
  if (error) return res.status(400).json({ message: error });
  const doc = await Session.create({ ...data, createdBy: req.user.id });
  await logActivity(req.user, `Scheduled ${data.subject} for ${classLabel(data.grade, data.section)}`);
  res.status(201).json(doc);
});

// Schedule import (Excel): skips recurring sessions that already exist (same class, day, start time, subject)
r.post('/bulk', async (req, res) => {
  const list = Array.isArray(req.body.sessions) ? req.body.sessions.slice(0, 500) : [];
  const invalid = [], good = [];
  list.forEach((x, i) => { const { data, error } = parse(x); error ? invalid.push({ row: i + 1, reason: error }) : good.push(data); });
  const key = (s) => [s.grade, s.section, s.dayOfWeek, s.startTime, s.subject.toLowerCase()].join('|');
  const have = new Set((await Session.find({ date: '' }).select('grade section dayOfWeek startTime subject').lean()).map(key));
  const fresh = []; let skipped = 0;
  for (const s of good) {
    if (!s.date) { const k = key(s); if (have.has(k)) { skipped++; continue; } have.add(k); }
    fresh.push({ ...s, createdBy: req.user.id });
  }
  if (fresh.length) await Session.insertMany(fresh);
  await logActivity(req.user, `Imported ${fresh.length} sessions from Excel`);
  res.json({ created: fresh.length, skipped, invalid });
});

r.put('/:id', async (req, res) => {
  const { data, error } = parse(req.body);
  if (error) return res.status(400).json({ message: error });
  const doc = await Session.findByIdAndUpdate(req.params.id, data, { new: true });
  if (!doc) return res.status(404).json({ message: 'Session not found' });
  res.json(doc);
});

r.delete('/:id', async (req, res) => {
  const doc = await Session.findByIdAndDelete(req.params.id);
  if (doc) { await Attendance.deleteMany({ session: doc._id }); await logActivity(req.user, `Removed session ${doc.subject}`); }
  res.json({ ok: true });
});

export default r;
