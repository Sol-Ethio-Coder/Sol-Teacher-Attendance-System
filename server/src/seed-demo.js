// Optional demo data:  npm run seed   (3 classes, a weekly timetable, 2 weeks of attendance)
import 'dotenv/config';
import mongoose from 'mongoose';
import { Student, Session, Attendance, User, addDays, dowOf } from './models.js';
import { ensureAdmin } from './seed.js';

const first = ['Abel', 'Hana', 'Dawit', 'Selam', 'Yonas', 'Meron', 'Kaleb', 'Tigist', 'Samuel', 'Bethel', 'Nahom', 'Rediet', 'Eyob', 'Mekdes', 'Biniyam'];
const last = ['Tesfaye', 'Bekele', 'Alemu', 'Girma', 'Hailu', 'Kebede', 'Mulugeta', 'Assefa'];
await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sol_attendance');
await ensureAdmin();
const admin = await User.findOne({ role: 'admin' });
const classes = [['9', 'A'], ['9', 'B'], ['10', 'A']];
let n = 1;
for (const [grade, section] of classes)
  for (const f of first) {
    const studentId = `SOL-${String(n).padStart(4, '0')}`; n++;
    await Student.updateOne({ studentId }, { $set: { name: `${f} ${last[n % last.length]}`, grade, section } }, { upsert: true });
  }
await Session.deleteMany({}); await Attendance.deleteMany({});
const subjects = ['Mathematics', 'English', 'Physics'];
const sessions = [];
for (const [ci, [grade, section]] of classes.entries())
  for (let day = 1; day <= 5; day++) {
    const ict = day === 3 || day === 5;
    sessions.push(await Session.create({
      type: ict ? 'ict_lab' : 'classroom', grade, section, subject: ict ? 'ICT' : subjects[(day + ci) % 3],
      location: ict ? 'ICT Lab' : `Room ${grade}${section}`, dayOfWeek: day,
      startTime: `0${8 + ci}:00`, endTime: `0${8 + ci}:45`, createdBy: admin._id,
    }));
  }
const today = new Date().toISOString().slice(0, 10);
const rows = [];
for (let i = 14; i >= 1; i--) {
  const date = addDays(today, -i);
  for (const s of sessions.filter((x) => x.dayOfWeek === dowOf(date)))
    for (const st of await Student.find({ grade: s.grade, section: s.section })) {
      const p = Math.random();
      rows.push({ session: s._id, date, student: st._id, status: p < 0.8 ? 'present' : p < 0.88 ? 'absent' : p < 0.96 ? 'late' : 'excused', markedBy: admin._id, clientTime: Date.now() });
    }
}
await Attendance.insertMany(rows);
console.log(`Demo data ready: ${n - 1} students, ${sessions.length} sessions, ${rows.length} attendance records.`);
await mongoose.disconnect();
