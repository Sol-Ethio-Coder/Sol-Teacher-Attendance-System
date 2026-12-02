import { Router } from 'express';
import { Student, Attendance, logActivity, normGrade, normSection } from '../models.js';
import { auth } from '../middleware.js';

const r = Router();
r.use(auth);

const clean = (b = {}) => ({
  studentId: String(b.studentId ?? '').trim(),
  name: String(b.name ?? '').trim().replace(/\s+/g, ' '),
  grade: normGrade(b.grade),
  section: normSection(b.section),
});
const problem = (s) =>
  !s.studentId ? 'Student ID is required' :
  !s.name ? 'Name is required' :
  !s.grade ? 'Grade is required' :
  !s.section ? 'Section is required' :
  (s.studentId.length > 40 || s.name.length > 120 || s.grade.length > 20 || s.section.length > 20) ? 'A value is too long' : null;

r.get('/', async (_req, res) =>
  res.json(await Student.find().sort({ grade: 1, section: 1, name: 1 }).collation({ locale: 'en', numericOrdering: true }).lean()));

r.post('/', async (req, res) => {
  const s = clean(req.body); const p = problem(s);
  if (p) return res.status(400).json({ message: p });
  const doc = await Student.create(s);
  await logActivity(req.user, `Added student ${s.name}`);
  res.status(201).json(doc);
});

r.put('/:id', async (req, res) => {
  const s = clean(req.body); const p = problem(s);
  if (p) return res.status(400).json({ message: p });
  const doc = await Student.findByIdAndUpdate(req.params.id, s, { new: true, runValidators: true });
  if (!doc) return res.status(404).json({ message: 'Student not found' });
  await logActivity(req.user, `Updated student ${s.name}`);
  res.json(doc);
});

r.delete('/:id', async (req, res) => {
  const doc = await Student.findByIdAndDelete(req.params.id);
  if (doc) { await Attendance.deleteMany({ student: doc._id }); await logActivity(req.user, `Deleted student ${doc.name}`); }
  res.json({ ok: true });
});

r.post('/bulk-delete', async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
  await Attendance.deleteMany({ student: { $in: ids } });
  const out = await Student.deleteMany({ _id: { $in: ids } });
  await logActivity(req.user, `Deleted ${out.deletedCount} students`);
  res.json({ deleted: out.deletedCount });
});

// Excel import: the browser parses/previews the file, the server re-validates and saves.
r.post('/bulk', async (req, res) => {
  const list = Array.isArray(req.body.students) ? req.body.students.slice(0, 5000) : [];
  const update = req.body.onDuplicate === 'update';
  const seen = new Set(), invalid = [], valid = [];
  list.forEach((x, i) => {
    const s = clean(x); const p = problem(s);
    if (p) return invalid.push({ row: i + 1, reason: p });
    if (seen.has(s.studentId)) return invalid.push({ row: i + 1, reason: 'Duplicate ID inside the file' });
    seen.add(s.studentId); valid.push(s);
  });
  const existing = new Set((await Student.find({ studentId: { $in: [...seen] } }).select('studentId').lean()).map((x) => x.studentId));
  const fresh = valid.filter((s) => !existing.has(s.studentId));
  const dup = valid.filter((s) => existing.has(s.studentId));
  if (fresh.length) await Student.insertMany(fresh, { ordered: false });
  if (update && dup.length) await Student.bulkWrite(dup.map((s) => ({ updateOne: { filter: { studentId: s.studentId }, update: { $set: s } } })));
  await logActivity(req.user, `Imported ${fresh.length} students from Excel`);
  res.json({ created: fresh.length, updated: update ? dup.length : 0, skipped: update ? 0 : dup.length, invalid });
});

export default r;
