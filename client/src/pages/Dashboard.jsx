import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarClock, ClipboardCheck, GraduationCap, Percent, Presentation } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useAuth } from '../context.jsx';
import { Empty, PageHeader, Spinner } from '../components/ui.jsx';
import { STATUS, STATUS_KEYS, TYPE, classLabel, niceDate, shortDate, todayStr } from '../lib/utils.js';

const tip = { contentStyle: { background: 'var(--tip-bg)', color: 'var(--tip-fg)', border: '1px solid var(--tip-bd)', borderRadius: 8, fontSize: 12 } };

export default function Dashboard() {
  const { user } = useAuth();
  const date = todayStr();
  const { data, loading, error } = useAsync(() => api.get(`/dashboard?date=${date}`), [date]);
  if (loading) return <Spinner />;
  if (error) return <Empty title="Dashboard unavailable">{error}</Empty>;
  const d = data;
  const pie = STATUS_KEYS.map((k) => ({ name: STATUS[k].label, value: d.today[k], color: STATUS[k].color })).filter((x) => x.value);
  const stats = [
    ['Total students', d.totalStudents, GraduationCap, `${d.totalClasses} classes`],
    ['Sessions today', d.todaySessions.length, CalendarClock, `${d.totalSessions} in the weekly timetable`],
    ['Marked today', Object.values(d.today).reduce((a, b) => a + b, 0), ClipboardCheck, 'attendance entries'],
    ['Attendance rate today', `${d.todayRate}%`, Percent, 'present and late, excused not counted'],
  ];
  return (
    <>
      <PageHeader title={`Good day, ${user.name.split(' ')[0]}`} subtitle={niceDate(date)}>
        <Link to="/attendance" className="btn-primary"><ClipboardCheck size={16} /> Take attendance</Link>
      </PageHeader>

      {d.offline && <p className="mb-4 rounded-lg bg-sol-50 px-4 py-2.5 text-sm text-sol-600 dark:bg-sol-600/20 dark:text-sol-300">Offline: showing the data saved on this device. The activity log needs internet.</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, value, Icon, sub]) => (
          <div key={label} className="card p-4">
            <div className="flex items-center justify-between text-ink-500"><span className="text-sm">{label}</span><Icon size={18} /></div>
            <div className="mt-2 font-serif text-3xl font-semibold text-brand-800 dark:text-brand-200">{value}</div>
            <div className="mt-0.5 text-xs text-ink-500">{sub}</div>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <section className="card p-4 lg:col-span-2">
          <h2 className="mb-3 text-lg font-semibold">Last 7 days</h2>
          <div className="h-64 text-ink-500">
            <ResponsiveContainer>
              <BarChart data={d.trend.map((t) => ({ ...t, day: shortDate(t.date) }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.15} vertical={false} />
                <XAxis dataKey="day" tick={{ fill: 'currentColor', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: 'currentColor', fontSize: 12 }} axisLine={false} tickLine={false} width={32} />
                <Tooltip {...tip} cursor={{ fill: 'currentColor', opacity: 0.08 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {STATUS_KEYS.map((k) => <Bar key={k} dataKey={k} name={STATUS[k].label} stackId="a" fill={STATUS[k].color} />)}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card p-4">
          <h2 className="mb-3 text-lg font-semibold">Today by status</h2>
          {pie.length ? (
            <div className="h-64"><ResponsiveContainer><PieChart>
              <Pie data={pie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2} stroke="none">{pie.map((p) => <Cell key={p.name} fill={p.color} />)}</Pie>
              <Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart></ResponsiveContainer></div>
          ) : <Empty title="Nothing marked yet">Attendance taken today will appear here.</Empty>}
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <section className="card lg:col-span-3">
          <h2 className="border-b border-ink-200 px-4 py-3 text-lg font-semibold dark:border-ink-800">Today's sessions</h2>
          {d.todaySessions.length === 0 ? (
            <Empty icon={Presentation} title="No sessions today">Add lessons and ICT Lab slots in the <Link className="link" to="/schedule">weekly schedule</Link>.</Empty>
          ) : (
            <ul className="divide-y divide-ink-200 dark:divide-ink-800">
              {d.todaySessions.map((s) => (
                <li key={s._id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="w-24 text-sm font-semibold tabular-nums">{s.startTime}–{s.endTime}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{s.subject} <span className="text-ink-500">· {classLabel(s.grade, s.section)}</span></div>
                    <div className="text-xs text-ink-500">{TYPE[s.type]} · {s.location}</div>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.marked ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300'}`}>{s.marked ? `${s.marked}/${s.size} marked` : 'Not taken'}</span>
                  <Link className="btn-ghost !min-h-[34px] !px-3" to={`/attendance?session=${s._id}&date=${date}`}>{s.marked ? 'Edit' : 'Take'}</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card lg:col-span-2">
          <h2 className="border-b border-ink-200 px-4 py-3 text-lg font-semibold dark:border-ink-800">Recent activity</h2>
          {d.recent.length === 0 ? <Empty title="No activity yet">Actions you take will be listed here.</Empty> : (
            <ul className="divide-y divide-ink-200 dark:divide-ink-800">
              {d.recent.map((a) => (
                <li key={a._id} className="px-4 py-2.5 text-sm"><div>{a.action}</div><div className="text-xs text-ink-500">{a.userName} · {new Date(a.createdAt).toLocaleString()}</div></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
