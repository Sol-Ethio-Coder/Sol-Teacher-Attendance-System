import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useAuth } from '../context.jsx';
import { Empty, Field, Modal, PageHeader, Spinner, useToast } from '../components/ui.jsx';
import Students from './Students.jsx';
import Schedule from './Schedule.jsx';
import Reports from './Reports.jsx';
import { STATUS_KEYS, STATUS, addDays, classLabel, classKey, distinctClasses, todayStr } from '../lib/utils.js';

const TABS = [['overview', 'Overview'], ['teachers', 'Teachers'], ['classes', 'Classes'], ['students', 'Students'], ['schedule', 'Schedules'], ['attendance', 'Attendance'], ['reports', 'Reports']];

function Overview() {
  const toast = useToast();
  const dash = useAsync(() => api.get(`/dashboard?date=${todayStr()}`), []);
  const users = useAsync(() => api.get('/users'), []);
  const [pw, setPw] = useState({ current: '', next: '' });
  const change = async (e) => {
    e.preventDefault();
    try { await api.post('/auth/change-password', pw); toast('Password changed'); setPw({ current: '', next: '' }); } catch (x) { toast(x.message, 'error'); }
  };
  if (dash.loading || users.loading) return <Spinner />;
  const d = dash.data;
  const cards = [['Accounts', users.data?.length ?? '–'], ['Students', d?.totalStudents ?? '–'], ['Classes', d?.totalClasses ?? '–'], ['Sessions per week', d?.totalSessions ?? '–']];
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="grid grid-cols-2 gap-3 lg:col-span-2">
        {cards.map(([l, v]) => <div key={l} className="card p-4"><div className="text-sm text-ink-500">{l}</div><div className="font-serif text-3xl font-semibold text-brand-800 dark:text-brand-200">{v}</div></div>)}
        <section className="card col-span-2">
          <h2 className="border-b border-ink-200 px-4 py-3 text-lg font-semibold dark:border-ink-800">Recent activity</h2>
          {d?.recent?.length ? <ul className="divide-y divide-ink-200 dark:divide-ink-800">{d.recent.map((a) => <li key={a._id} className="px-4 py-2.5 text-sm">{a.action}<div className="text-xs text-ink-500">{a.userName} · {new Date(a.createdAt).toLocaleString()}</div></li>)}</ul> : <Empty title="No activity yet">Actions by teachers appear here.</Empty>}
        </section>
      </div>
      <form onSubmit={change} className="card h-fit space-y-3 p-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><KeyRound size={18} /> Change my password</h2>
        <Field label="Current password"><input className="input" type="password" autoComplete="current-password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
        <Field label="New password" hint="At least 8 characters"><input className="input" type="password" autoComplete="new-password" minLength={8} required value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
        <button className="btn-primary w-full">Update password</button>
      </form>
    </div>
  );
}

function UserForm({ u, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'teacher', active: true, ...u });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    try {
      const body = { name: f.name, email: f.email, role: f.role, active: f.active, ...(f.password ? { password: f.password } : {}) };
      u?.id ? await api.put(`/users/${u.id}`, body) : await api.post('/users', { ...body, password: f.password });
      toast('Account saved'); onSaved();
    } catch (x) { toast(x.message, 'error'); }
  };
  return (
    <Modal title={u?.id ? 'Edit account' : 'Add teacher account'} onClose={onClose} footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button form="uf" className="btn-primary">Save account</button></>}>
      <form id="uf" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name"><input className="input" required value={f.name} onChange={set('name')} /></Field>
        <Field label="Email"><input className="input" type="email" required value={f.email} onChange={set('email')} /></Field>
        <Field label={u?.id ? 'New password' : 'Password'} hint={u?.id ? 'Leave empty to keep the current one' : 'At least 8 characters'}><input className="input" type="password" minLength={8} required={!u?.id} autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
        <Field label="Role"><select className="input" value={f.role} onChange={set('role')}><option value="teacher">Teacher</option><option value="admin">Administrator</option></select></Field>
        {u?.id && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Account is active (can sign in)</label>}
      </form>
    </Modal>
  );
}

function Teachers() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => api.get('/users'), []);
  const [edit, setEdit] = useState(null);
  const del = async (u) => { if (!confirm(`Delete the account for ${u.name}?`)) return; try { await api.del(`/users/${u.id}`); toast('Account deleted'); reload(); } catch (e) { toast(e.message, 'error'); } };
  return (
    <>
      <div className="mb-3 flex justify-end"><button className="btn-primary" onClick={() => setEdit({})}><Plus size={16} /> Add account</button></div>
      <div className="card overflow-x-auto">
        {loading ? <Spinner /> : error ? <Empty title="Could not load accounts">{error}</Empty> : (
          <table className="w-full min-w-[520px]"><thead className="bg-ink-100 dark:bg-ink-800"><tr><th className="th">Name</th><th className="th">Email</th><th className="th">Role</th><th className="th">Status</th><th className="th w-24" /></tr></thead>
            <tbody className="divide-y divide-ink-200 dark:divide-ink-800">{data.map((u) => (
              <tr key={u.id}><td className="td font-medium">{u.name}{u.id === user.id && <span className="ml-2 text-xs text-ink-500">(you)</span>}</td><td className="td">{u.email}</td><td className="td capitalize">{u.role}</td>
                <td className="td">{u.active ? 'Active' : 'Disabled'}</td>
                <td className="td"><div className="flex justify-end"><button className="btn-icon" aria-label={`Edit ${u.name}`} onClick={() => setEdit(u)}><Pencil size={16} /></button>{u.id !== user.id && <button className="btn-icon hover:!text-rose-600" aria-label={`Delete ${u.name}`} onClick={() => del(u)}><Trash2 size={16} /></button>}</div></td></tr>
            ))}</tbody></table>
        )}
      </div>
      {edit && <UserForm u={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </>
  );
}

function Classes() {
  const toast = useToast();
  const stu = useAsync(() => api.get('/students'), []);
  const ses = useAsync(() => api.get('/sessions'), []);
  if (stu.loading || ses.loading) return <Spinner />;
  const classes = distinctClasses(stu.data || []);
  const wipe = async (c) => {
    if (!confirm(`Delete all ${c.count} students in ${classLabel(c.grade, c.section)} and their attendance?`)) return;
    try { await api.post('/students/bulk-delete', { ids: stu.data.filter((s) => classKey(s.grade, s.section) === c.key).map((s) => s._id) }); toast('Class students deleted'); stu.reload(); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <div className="card overflow-x-auto">
      {!classes.length ? <Empty title="No classes yet">Classes appear automatically from the grade and section of your students. <Link className="link" to="/students">Import students</Link>.</Empty> : (
        <table className="w-full min-w-[480px]"><thead className="bg-ink-100 dark:bg-ink-800"><tr><th className="th">Class</th><th className="th">Students</th><th className="th">Weekly sessions</th><th className="th w-24" /></tr></thead>
          <tbody className="divide-y divide-ink-200 dark:divide-ink-800">{classes.map((c) => (
            <tr key={c.key}><td className="td font-medium">{classLabel(c.grade, c.section)}</td><td className="td">{c.count}</td><td className="td">{(ses.data || []).filter((s) => classKey(s.grade, s.section) === c.key).length}</td>
              <td className="td text-right"><button className="text-sm font-semibold text-rose-600" onClick={() => wipe(c)}>Delete students</button></td></tr>
          ))}</tbody></table>
      )}
    </div>
  );
}

function Records() {
  const toast = useToast();
  const students = useAsync(() => api.get('/students'), []);
  const [flt, setFlt] = useState({ from: addDays(todayStr(), -7), to: todayStr(), cls: '', status: '' });
  const [grade, section] = flt.cls ? flt.cls.split('|') : ['', ''];
  const rec = useAsync(() => { const p = new URLSearchParams({ from: flt.from, to: flt.to }); if (flt.status) p.set('status', flt.status); if (grade) { p.set('grade', grade); p.set('section', section); } return api.get(`/attendance?${p}`); }, [flt.from, flt.to, flt.cls, flt.status]);
  const patch = async (r, body) => { try { await api.put(`/attendance/${r._id}`, body); toast('Record updated'); rec.reload(); } catch (e) { toast(e.message, 'error'); } };
  const del = async (r) => { if (!confirm('Delete this attendance record?')) return; try { await api.del(`/attendance/${r._id}`); toast('Record deleted'); rec.reload(); } catch (e) { toast(e.message, 'error'); } };
  return (
    <>
      <div className="card mb-3 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="From"><input type="date" className="input" value={flt.from} onChange={(e) => setFlt({ ...flt, from: e.target.value })} /></Field>
        <Field label="To"><input type="date" className="input" value={flt.to} onChange={(e) => setFlt({ ...flt, to: e.target.value })} /></Field>
        <Field label="Class"><select className="input" value={flt.cls} onChange={(e) => setFlt({ ...flt, cls: e.target.value })}><option value="">All classes</option>{distinctClasses(students.data || []).map((c) => <option key={c.key} value={c.key}>{classLabel(c.grade, c.section)}</option>)}</select></Field>
        <Field label="Status"><select className="input" value={flt.status} onChange={(e) => setFlt({ ...flt, status: e.target.value })}><option value="">Any status</option>{STATUS_KEYS.map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}</select></Field>
      </div>
      <div className="card overflow-x-auto">
        {rec.loading ? <Spinner /> : rec.error ? <Empty title="Could not load records">{rec.error}</Empty> : !rec.data.length ? <Empty title="No records">Nothing matches these filters.</Empty> : (
          <table className="w-full min-w-[720px]"><thead className="bg-ink-100 dark:bg-ink-800"><tr><th className="th">Date</th><th className="th">Student</th><th className="th">Session</th><th className="th">Status</th><th className="th">Note</th><th className="th w-12" /></tr></thead>
            <tbody className="divide-y divide-ink-200 dark:divide-ink-800">{rec.data.map((r) => (
              <tr key={r._id}><td className="td tabular-nums">{r.date}</td><td className="td"><div className="font-medium">{r.student.name}</div><div className="text-xs text-ink-500">{classLabel(r.student.grade, r.student.section)}</div></td><td className="td">{r.session.subject}</td>
                <td className="td"><select aria-label="Status" className="input !w-auto !py-1" value={r.status} onChange={(e) => patch(r, { status: e.target.value })}>{STATUS_KEYS.map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}</select></td>
                <td className="td"><input aria-label="Note" className="input !py-1" defaultValue={r.note} onBlur={(e) => e.target.value !== (r.note || '') && patch(r, { note: e.target.value })} /></td>
                <td className="td"><button className="btn-icon hover:!text-rose-600" aria-label="Delete record" onClick={() => del(r)}><Trash2 size={16} /></button></td></tr>
            ))}</tbody></table>
        )}
      </div>
      {rec.data?.length >= 1500 && <p className="mt-2 text-xs text-ink-500">Showing the latest 1500 records. Narrow the dates to see others.</p>}
    </>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('overview');
  const views = { overview: <Overview />, teachers: <Teachers />, classes: <Classes />, students: <Students />, schedule: <Schedule />, attendance: <Records />, reports: <Reports /> };
  return (
    <>
      <PageHeader title="Admin panel" subtitle="Accounts, classes, schedules, attendance records and reports" />
      <div className="-mx-3 mb-5 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-1 border-b border-ink-200 dark:border-ink-800" role="tablist">
          {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === k ? 'border-sol-400 text-brand-800 dark:text-white' : 'border-transparent text-ink-500 hover:text-ink-800 dark:hover:text-ink-200'}`}>{l}</button>)}
        </div>
      </div>
      {views[tab]}
    </>
  );
}
