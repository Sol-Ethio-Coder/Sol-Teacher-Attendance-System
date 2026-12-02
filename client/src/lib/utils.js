export const pad = (n) => String(n).padStart(2, '0');
export const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => fmt(new Date());
export const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return fmt(d); };
export const dowOf = (s) => parseDate(s).getDay();
export const weekStart = (s) => { const d = dowOf(s); return addDays(s, d === 0 ? -6 : 1 - d); };
export const monthRange = (s) => { const d = parseDate(s); return [fmt(new Date(d.getFullYear(), d.getMonth(), 1)), fmt(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; };
export const niceDate = (s) => parseDate(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const shortDate = (s) => parseDate(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' });
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEKDAYS = [1, 2, 3, 4, 5];

export const classLabel = (g, s) => `Grade ${g}-${s}`;
export const classKey = (g, s) => `${g}|${s}`;
export const cmpNum = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });
export const cmpStudents = (a, b) => cmpNum(a.grade, b.grade) || cmpNum(a.section, b.section) || a.name.localeCompare(b.name);
export const distinctClasses = (students) => {
  const m = new Map();
  students.forEach((s) => { const k = classKey(s.grade, s.section); m.set(k, { key: k, grade: s.grade, section: s.section, count: (m.get(k)?.count || 0) + 1 }); });
  return [...m.values()].sort((a, b) => cmpNum(a.grade, b.grade) || cmpNum(a.section, b.section));
};

export const STATUS = {
  present: { label: 'Present', short: 'P', color: '#2b8664', on: 'bg-emerald-600 text-white border-emerald-600', chip: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
  absent: { label: 'Absent', short: 'A', color: '#e11d48', on: 'bg-rose-600 text-white border-rose-600', chip: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' },
  late: { label: 'Late', short: 'L', color: '#f5b020', on: 'bg-sol-400 text-brand-950 border-sol-400', chip: 'bg-sol-100 text-sol-600 dark:bg-sol-600/20 dark:text-sol-300' },
  excused: { label: 'Excused', short: 'E', color: '#0ea5e9', on: 'bg-sky-600 text-white border-sky-600', chip: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300' },
};
export const STATUS_KEYS = Object.keys(STATUS);
export const TYPE = { classroom: 'Classroom', ict_lab: 'ICT Lab' };
