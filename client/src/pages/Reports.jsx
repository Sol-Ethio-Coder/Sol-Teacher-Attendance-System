import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FileSpreadsheet, FileText, FileBarChart } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { Empty, PageHeader, Spinner, useToast } from '../components/ui.jsx';
import { exportExcel, exportPdf } from '../lib/export.js';
import { STATUS, STATUS_KEYS, addDays, classKey, classLabel, distinctClasses, monthRange, shortDate, todayStr, weekStart } from '../lib/utils.js';

const PERIODS = [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['termly', 'Termly'], ['custom', 'Custom']];
const tip = { contentStyle: { background: 'var(--tip-bg)', color: 'var(--tip-fg)', border: '1px solid var(--tip-bd)', borderRadius: 8, fontSize: 12 } };
const defaultTerm = () => { const t = new Date(); const y = t.getMonth() >= 8 ? t.getFullYear() : t.getFullYear() - 1; return { from: `${y}-09-01`, to: todayStr() }; };
const loadTerm = () => { try { return JSON.parse(localStorage.getItem('sta:term')) || defaultTerm(); } catch { return defaultTerm(); } };

export default function Reports() {
  const toast = useToast();
  const [period, setPeriod] = useState('weekly');
  const [anchor, setAnchor] = useState(todayStr());
  const [term, setTerm] = useState(loadTerm);
  const [custom, setCustom] = useState({ from: addDays(todayStr(), -14), to: todayStr() });
  const [cls, setCls] = useState('');
  const [type, setType] = useState('all');
  const [busy, setBusy] = useState('');
  const students = useAsync(() => api.get('/students'), []);
  const classes = distinctClasses(students.data || []);

  const [from, to] = useMemo(() => {
    if (period === 'daily') return [anchor, anchor];
    if (period === 'weekly') { const w = weekStart(anchor); return [w, addDays(w, 4)]; }
    if (period === 'monthly') return monthRange(anchor);
    if (period === 'termly') return [term.from, term.to];
    return [custom.from, custom.to];
  }, [period, anchor, term, custom]);

  const [grade, section] = cls ? cls.split('|') : ['', ''];
  const rep = useAsync(() => {
    if (!from || !to || from > to) return Promise.reject(new Error('The end date must be after the start date.'));
    const p = new URLSearchParams({ from, to, type });
    if (grade) { p.set('grade', grade); p.set('section', section); }
    return api.get(`/reports?${p}`);
  }, [from, to, cls, type]);

  const meta = {
    title: `${PERIODS.find((p) => p[0] === period)[1]} attendance report`,
    scope: `${cls ? classLabel(grade, section) : 'All classes'} · ${type === 'all' ? 'Classroom and ICT Lab' : type === 'ict_lab' ? 'ICT Lab' : 'Classroom'}`,
    file: `sol-attendance-${period}-${from}_to_${to}`,
  };
  const run = (kind, fn) => async () => { setBusy(kind); try { await fn(rep.data, meta); } catch (e) { toast(e.message || 'Export failed', 'error'); } setBusy(''); };
  const d = rep.data;
  const setTermVal = (k, v) => { const n = { ...term, [k]: v }; setTerm(n); localStorage.setItem('sta:term', JSON.stringify(n)); };

  return (
    <>
      <PageHeader title="Reports" subtitle={`${from} to ${to}`}>
        <button className="btn-ghost" disabled={!d?.records.length || busy} onClick={run('x', exportExcel)}><FileSpreadsheet size={16} /> {busy === 'x' ? 'Preparing…' : 'Excel'}</button>
        <button className="btn-primary" disabled={!d?.records.length || busy} onClick={run('p', exportPdf)}><FileText size={16} /> {busy === 'p' ? 'Preparing…' : 'PDF'}</button>
      </PageHeader>

      <div className="card mb-4 space-y-3 p-4">
        <div className="flex flex-wrap gap-2" role="tablist">
          {PERIODS.map(([k, label]) => <button key={k} role="tab" aria-selected={period === k} onClick={() => setPeriod(k)} className={`rounded-full border px-4 py-1.5 text-sm font-medium ${period === k ? 'border-brand-700 bg-brand-700 text-white' : 'border-ink-300 dark:border-ink-700'}`}>{label}</button>)}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {['daily', 'weekly', 'monthly'].includes(period) && <div><label className="label">{period === 'daily' ? 'Date' : period === 'weekly' ? 'Any day in the week' : 'Any day in the month'}</label><input type="date" className="input" value={anchor} onChange={(e) => e.target.value && setAnchor(e.target.value)} /></div>}
          {period === 'termly' && <><div><label className="label">Term starts</label><input type="date" className="input" value={term.from} onChange={(e) => setTermVal('from', e.target.value)} /></div><div><label className="label">Term ends</label><input type="date" className="input" value={term.to} onChange={(e) => setTermVal('to', e.target.value)} /></div></>}
          {period === 'custom' && <><div><label className="label">From</label><input type="date" className="input" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></div><div><label className="label">To</label><input type="date" className="input" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></div></>}
          <div><label className="label">Class</label><select className="input" value={cls} onChange={(e) => setCls(e.target.value)}><option value="">All classes</option>{classes.map((c) => <option key={c.key} value={classKey(c.grade, c.section)}>{classLabel(c.grade, c.section)}</option>)}</select></div>
          <div><label className="label">Session type</label><select className="input" value={type} onChange={(e) => setType(e.target.value)}><option value="all">Classroom and ICT Lab</option><option value="classroom">Classroom only</option><option value="ict_lab">ICT Lab only</option></select></div>
        </div>
      </div>

      {d?.offline && <p className="mb-4 rounded-lg bg-sol-50 px-4 py-2.5 text-sm text-sol-600 dark:bg-sol-600/20 dark:text-sol-300">Offline: built from the data saved on this device (attendance from {d.coverage} onward).</p>}
      {rep.loading ? <Spinner label="Building report" /> : rep.error ? <div className="card"><Empty title="Report unavailable">{rep.error}</Empty></div> : !d.records.length ? (
        <div className="card"><Empty icon={FileBarChart} title="No attendance in this period">Change the dates or filters, or take attendance first.</Empty></div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
            {STATUS_KEYS.map((k) => <div key={k} className="card p-4"><div className="text-sm text-ink-500">{STATUS[k].label}</div><div className="font-serif text-3xl font-semibold tabular-nums" style={{ color: STATUS[k].color }}>{d.summary[k]}</div></div>)}
            <div className="card col-span-2 p-4 md:col-span-1"><div className="text-sm text-ink-500">Attendance rate</div><div className="font-serif text-3xl font-semibold text-brand-800 dark:text-brand-200">{d.summary.rate}%</div><div className="text-xs text-ink-500">{d.summary.students} students · {d.summary.days} days</div></div>
          </div>
          <section className="card mb-4 p-4">
            <h2 className="mb-3 text-lg font-semibold">By day</h2>
            <div className="h-64 text-ink-500"><ResponsiveContainer><BarChart data={d.byDate.map((x) => ({ ...x, day: shortDate(x.date) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.15} vertical={false} />
              <XAxis dataKey="day" tick={{ fill: 'currentColor', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: 'currentColor', fontSize: 12 }} axisLine={false} tickLine={false} width={32} />
              <Tooltip {...tip} cursor={{ fill: 'currentColor', opacity: 0.08 }} /><Legend wrapperStyle={{ fontSize: 12 }} />
              {STATUS_KEYS.map((k) => <Bar key={k} dataKey={k} name={STATUS[k].label} stackId="a" fill={STATUS[k].color} />)}
            </BarChart></ResponsiveContainer></div>
          </section>
          <section className="card overflow-hidden">
            <h2 className="border-b border-ink-200 px-4 py-3 text-lg font-semibold dark:border-ink-800">By student</h2>
            <div className="overflow-x-auto"><table className="w-full min-w-[640px]">
              <thead className="bg-ink-100 dark:bg-ink-800"><tr><th className="th">Student</th><th className="th">Class</th><th className="th">Present</th><th className="th">Absent</th><th className="th">Late</th><th className="th">Excused</th><th className="th w-44">Rate</th></tr></thead>
              <tbody className="divide-y divide-ink-200 dark:divide-ink-800">
                {d.byStudent.map((s) => (
                  <tr key={s.studentId}><td className="td"><div className="font-medium">{s.name}</div><div className="text-xs text-ink-500">{s.studentId}</div></td><td className="td">{classLabel(s.grade, s.section)}</td>
                    <td className="td tabular-nums">{s.present}</td><td className="td tabular-nums">{s.absent}</td><td className="td tabular-nums">{s.late}</td><td className="td tabular-nums">{s.excused}</td>
                    <td className="td"><div className="flex items-center gap-2"><div className="h-2 flex-1 rounded-full bg-ink-200 dark:bg-ink-700"><div className={`h-2 rounded-full ${s.rate < 75 ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${s.rate}%` }} /></div><span className={`w-12 text-right text-sm font-semibold tabular-nums ${s.rate < 75 ? 'text-rose-600' : ''}`}>{s.rate}%</span></div></td></tr>
                ))}
              </tbody>
            </table></div>
          </section>
        </>
      )}
    </>
  );
}
