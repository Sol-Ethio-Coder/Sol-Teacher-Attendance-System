import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const ref = (name, extra = {}) => ({ type: Schema.Types.ObjectId, ref: name, ...extra });

export const STATUSES = ['present', 'absent', 'late', 'excused'];

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin', 'teacher'], default: 'teacher' },
  active: { type: Boolean, default: true },
}, { timestamps: true }));

const studentSchema = new Schema({
  studentId: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  grade: { type: String, required: true, trim: true },
  section: { type: String, required: true, trim: true },
}, { timestamps: true });
studentSchema.index({ grade: 1, section: 1 });
export const Student = model('Student', studentSchema);

// A session is a timetable slot: recurring weekly (dayOfWeek) or one-off (date).
export const Session = model('Session', new Schema({
  type: { type: String, enum: ['classroom', 'ict_lab'], default: 'classroom' },
  grade: { type: String, required: true },
  section: { type: String, required: true },
  subject: { type: String, required: true, trim: true },
  location: { type: String, required: true, trim: true },
  dayOfWeek: { type: Number, min: 1, max: 5, required: true },
  date: { type: String, default: '' }, // YYYY-MM-DD for one-off sessions
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  createdBy: ref('User'),
}, { timestamps: true }));

const attendanceSchema = new Schema({
  session: ref('Session', { required: true }),
  date: { type: String, required: true },
  student: ref('Student', { required: true }),
  status: { type: String, enum: STATUSES, required: true },
  note: { type: String, default: '', maxlength: 300 },
  markedBy: ref('User'),
  clientTime: { type: Number, default: 0 }, // device time of the save; newest wins on sync
}, { timestamps: true });
attendanceSchema.index({ session: 1, date: 1, student: 1 }, { unique: true });
attendanceSchema.index({ date: 1 });
export const Attendance = model('Attendance', attendanceSchema);

export const Activity = model('Activity', new Schema({
  user: ref('User'), userName: String, action: String,
}, { timestamps: true }));

export const logActivity = (user, action) =>
  Activity.create({ user: user?.id, userName: user?.name, action }).catch(() => {});

export const normGrade = (v) => String(v ?? '').trim().replace(/^grade\s*/i, '');
export const normSection = (v) => String(v ?? '').trim().toUpperCase();
export const classLabel = (g, s) => `Grade ${g}-${s}`;
export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00Z'));
export const dowOf = (s) => new Date(s + 'T00:00:00Z').getUTCDay();
export const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
