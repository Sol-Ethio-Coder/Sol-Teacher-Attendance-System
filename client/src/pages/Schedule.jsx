import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ClipboardCheck, MapPin, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import ImportSchedule from '../components/ImportSchedule.jsx';
import { Empty, Field, Modal, PageHeader, Spinner, useToast } from '../components/ui.jsx';
import { DAY_NAMES, TYPE, WEEKDAYS, addDays, classKey, classLabel, distinctClasses, parseDate, todayStr, weekStart } from '../lib/utils.js';

function SessionForm({ session, classes, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({
    type: 'classroom', cls: '', subject: '', location: '', repeat: 'weekly', dayOfWeek: 1, date: '', startTime: '08:00', endTime: '08:45',
    ...(session?._id ? { ...session, cls: classKey(session.grade, session.section), repeat: session.date ? 'once' : 'weekly' } : session),
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const opts = [...classes];
  if (session?._id && !opts.find((c) => c.key === f.cls)) opts.push({ key: f.cls, grade: session.grade, section: session.section });
  const submit = async (e) => {
    e.preventDefault();
    const [grade, section] = f.cls.split('|');
    if (!grade) return toast('Choose a class', 'error');
    if (f.repeat === 'once' && !f.date) return toast('Choose a date', 'error');
    setBusy(true);
    const body = { type: f.type, grade, section, subject: f.subject, location: f.location || (f.type === 'ict_lab' ? 'ICT Lab' : ''), startTime: f.startTime, endTime: f.endTime, dayOfWeek: Number(f.dayOfWeek), date: f.repeat === 'once' ? f.date : '' };
    try {
      session?._id ? await api.put(`/sessions/${session._id}`, body) : await api.post('/sessions', body);
      toast('Session saved'); onSaved();
    } catch (x) { toast(x.message, 'error'); setBusy(false); }
  };
  return (
    <Modal title={session?._id ? 'Edit session' : 'Add session'} onClose={onClose}
      footer={<><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button form="sess" className="btn-primary" disabled={busy}>Save session</button></>}>
      <form id="sess" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Session type">
          <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, location: f.location || (e.target.value === 'ict_lab' ? 'ICT Lab' : '') })}>
            <option value="classroom">Classroom lesson</option><option value="ict_lab">ICT Lab session</option>
          </select>
        </Field>
        <Field label="Class" hint={!opts.length ? 'Add students first to create classes.' : undefined}>
          <select className="input" required value={f.cls} onChange={set('cls')}><option value="">Choose a class</option>{opts.map((c) => <option key={c.key} value={c.key}>{classLabel(c.grade, c.section)}</option>)}</select>
        </Field>
        <Field label="Subject"><input className="input" required value={f.subject} onChange={set('subject')} placeholder="e.g. Mathematics" /></Field>
        <Field label="Location"><input className="input" required={f.type !== 'ict_lab'} value={f.location} onChange={set('location')} placeholder={f.type === 'ict_lab' ? 'ICT Lab' : 'e.g. Room 12'} /></Field>
        <Field label="Repeats">
          <select className="input" value={f.repeat} onChange={set('repeat')}><option value="weekly">Every week</option><option value="once">One date only</option></select>
        </Field>
        {f.repeat === 'weekly'
          ? <Field label="Day"><select className="input" value={f.dayOfWeek} onChange={set('dayOfWeek')}>{WEEKDAYS.map((d) => <option key={d} value={d}>{DAY_NAMES[d]}</option>)}</select></Field>
          : <Field label="Date" hint="Monday to Friday only"><input type="date" className="input" value={f.date} onChange={set('date')} /></Field>}
        <Field label="Starts"><input type="time" className="input" required value={f.startTime} onChange={set('startTime')} /></Field>
        <Field label="Ends"><input type="time" className="input" required value={f.endTime} onChange={set('endTime')} /></Field>
      </form>
    </Modal>
  );
}

export default function Schedule() {
  const toast = useToast();
  const sess = useAsync(() => api.get('/sessions'), []);
  const stu = useAsync(() => api.get('/students'), []);
  const [week, setWeek] = useState(weekStart(todayStr()));
  const [edit, setEdit] = useState(null);
  const [imp, setImp] = useState(false);
  const classes = distinctClasses(stu.data || []);
  const today = todayStr();
  const range = `${parseDate(week).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} – ${parseDate(addDays(week, 4)).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;

  const remove = async (s) => {
    if (!confirm(`Delete ${s.subject} (${classLabel(s.grade, s.section)})? Its attendance records are deleted too.`)) return;
    try { await api.del(`/sessions/${s._id}`); toast('Session deleted'); sess.reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <PageHeader title="Weekly schedule" subtitle="Classroom lessons and ICT Lab sessions, Monday to Friday">
        <button className="btn-ghost" onClick={() => setImp(true)}><Upload size={16} /> Import Excel</button>
        <button className="btn-primary" onClick={() => setEdit({ dayOfWeek: 1 })}><Plus size={16} /> Add session</button>
      </PageHeader>
      <div className="mb-4 flex items-center gap-2">
        <button className="btn-ghost !px-3" onClick={() => setWeek(addDays(week, -7))} aria-label="Previous week"><ChevronLeft size={16} /></button>
        <div className="min-w-[200px] text-center font-medium">{range}</div>
        <button className="btn-ghost !px-3" onClick={() => setWeek(addDays(week, 7))} aria-label="Next week"><ChevronRight size={16} /></button>
        <button className="btn-ghost" onClick={() => setWeek(weekStart(today))}>This week</button>
      </div>

      {sess.loading ? <Spinner /> : sess.error ? <Empty title="Could not load the schedule">{sess.error}</Empty> : (
        <div className="grid gap-3 lg:grid-cols-5">
          {WEEKDAYS.map((dow) => {
            const date = addDays(week, dow - 1);
            const list = (sess.data || []).filter((s) => (s.date ? s.date === date : s.dayOfWeek === dow)).sort((a, b) => a.startTime.localeCompare(b.startTime));
            return (
              <section key={dow} className={`card flex flex-col ${date === today ? 'ring-2 ring-sol-400' : ''}`}>
                <header className="flex items-center justify-between border-b border-ink-200 px-3 py-2 dark:border-ink-800">
                  <div><div className="font-serif font-semibold">{DAY_NAMES[dow]}</div><div className="text-xs text-ink-500">{parseDate(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</div></div>
                  <button className="btn-icon" aria-label={`Add session on ${DAY_NAMES[dow]}`} onClick={() => setEdit({ dayOfWeek: dow })}><Plus size={16} /></button>
                </header>
                <div className="flex-1 space-y-2 p-2">
                  {list.length === 0 && <p className="px-1 py-4 text-center text-xs text-ink-400">Free day</p>}
                  {list.map((s) => (
                    <article key={s._id} className={`rounded-lg border-l-4 bg-ink-50 p-2.5 text-sm dark:bg-ink-800 ${s.type === 'ict_lab' ? 'border-sol-400' : 'border-brand-500'}`}>
                      <div className="text-xs font-semibold tabular-nums">{s.startTime}–{s.endTime}{s.date && <span className="ml-1 font-normal text-ink-500">· one-off</span>}</div>
                      <div className="font-medium">{s.subject}</div>
                      <div className="text-xs text-ink-500">{classLabel(s.grade, s.section)} · {TYPE[s.type]}</div>
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-ink-500"><MapPin size={12} /> {s.location}</div>
                      <div className="mt-1.5 flex items-center gap-1">
                        <Link to={`/attendance?session=${s._id}&date=${date}`} className="flex items-center gap-1 rounded-md bg-brand-700 px-2 py-1 text-xs font-semibold text-white hover:bg-brand-800"><ClipboardCheck size={13} /> Attendance</Link>
                        <button className="btn-icon !h-7 !w-7" onClick={() => setEdit(s)} aria-label="Edit session"><Pencil size={14} /></button>
                        <button className="btn-icon !h-7 !w-7 hover:!text-rose-600" onClick={() => remove(s)} aria-label="Delete session"><Trash2 size={14} /></button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
      {edit && <SessionForm session={edit} classes={classes} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); sess.reload(); }} />}
      {imp && <ImportSchedule sessions={sess.data || []} students={stu.data || []} onClose={() => setImp(false)} onDone={() => { setImp(false); sess.reload(); }} />}
    </>
  );
}
