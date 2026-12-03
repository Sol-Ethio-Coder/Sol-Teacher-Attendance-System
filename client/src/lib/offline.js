// Rebuilds dashboard, registers and reports from the data downloaded to the device,
// using the same rules as the server (rate = (present + late) / (present + late + absent)).
import { addDays, classKey, classLabel, cmpNum, dowOf } from './utils.js';

const zero = () => ({ present: 0, absent: 0, late: 0, excused: 0 });
const rate = (c) => { const d = c.present + c.absent + c.late; return d ? Math.round(((c.present + c.late) / d) * 1000) / 10 : 100; };

// downloaded records, overlaid with registers saved on this device (the device copy is always newest)
export function mergedRecords(db, sheets) {
  const m = new Map();
  for (const [session, date, student, status, note] of db.records) m.set(`${session}|${date}|${student}`, { session, date, student, status, note });
  for (const sh of sheets)
    for (const [student, v] of Object.entries(sh.records))
      if (v && v.status) m.set(`${sh.session}|${sh.date}|${student}`, { session: sh.session, date: sh.date, student, status: v.status, note: v.note || '' });
  return [...m.values()];
}

export function buildSheet(db, sheets, session, date) {
  const records = {};
  for (const r of mergedRecords(db, sheets)) if (r.session === session && r.date === date) records[r.student] = { status: r.status, note: r.note };
  return { records };
}

export function buildDashboard(db, sheets, date) {
  const size = {};
  db.students.forEach((s) => { const k = classKey(s.grade, s.section); size[k] = (size[k] || 0) + 1; });
  const from = addDays(date, -6);
  const trend = Array.from({ length: 7 }, (_, i) => ({ date: addDays(from, i), ...zero() }));
  const today = zero(), perSession = {};
  for (const x of mergedRecords(db, sheets)) {
    if (x.date < from || x.date > date) continue;
    trend.find((t) => t.date === x.date)[x.status]++;
    if (x.date === date) { today[x.status]++; perSession[x.session] = (perSession[x.session] || 0) + 1; }
  }
  const dow = dowOf(date);
  const todaySessions = db.sessions
    .filter((s) => (s.date ? s.date === date : s.dayOfWeek === dow))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .map((s) => ({ ...s, size: size[classKey(s.grade, s.section)] || 0, marked: perSession[s._id] || 0 }));
  return {
    totalStudents: db.students.length, totalClasses: Object.keys(size).length, totalSessions: db.sessions.length,
    today, todayRate: rate(today), todaySessions, trend, recent: [], offline: true,
  };
}

export function buildReport(db, sheets, { from, to, grade, section, type }) {
  const g = String(grade || '').trim().replace(/^grade\s*/i, ''), sec = String(section || '').trim().toUpperCase();
  const stu = new Map(db.students.map((x) => [x._id, x])), ses = new Map(db.sessions.map((x) => [x._id, x]));
  const total = zero(), byStudent = new Map(), byDate = new Map(), records = [];
  let count = 0;
  for (const r of mergedRecords(db, sheets)) {
    if (r.date < from || r.date > to) continue;
    const st = stu.get(r.student), se = ses.get(r.session);
    if (!st || !se) continue;
    if ((g && st.grade !== g) || (sec && st.section !== sec) || (type && type !== 'all' && se.type !== type)) continue;
    count++; total[r.status]++;
    if (!byStudent.has(st._id)) byStudent.set(st._id, { studentId: st.studentId, name: st.name, grade: st.grade, section: st.section, ...zero() });
    byStudent.get(st._id)[r.status]++;
    if (!byDate.has(r.date)) byDate.set(r.date, { date: r.date, ...zero() });
    byDate.get(r.date)[r.status]++;
    records.push({ date: r.date, className: classLabel(st.grade, st.section), subject: se.subject, type: se.type, studentId: st.studentId, name: st.name, status: r.status, note: r.note || '' });
  }
  const students = [...byStudent.values()].map((v) => ({ ...v, total: v.present + v.absent + v.late + v.excused, rate: rate(v) }))
    .sort((a, b) => cmpNum(a.grade, b.grade) || a.section.localeCompare(b.section) || a.name.localeCompare(b.name));
  records.sort((a, b) => a.date.localeCompare(b.date) || a.className.localeCompare(b.className) || a.name.localeCompare(b.name));
  return {
    from, to, offline: true, coverage: db.from,
    summary: { ...total, total: count, rate: rate(total), students: students.length, days: byDate.size },
    byStudent: students, byDate: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)), records,
  };
}
