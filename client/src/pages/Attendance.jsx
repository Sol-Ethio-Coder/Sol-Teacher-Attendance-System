import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarX2, Check, CheckCheck, CloudOff, Loader2, MessageSquare, Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { useOnline } from '../lib/hooks.js';
import { Empty, PageHeader, Spinner, useToast } from '../components/ui.jsx';
import { STATUS, STATUS_KEYS, TYPE, addDays, classLabel, cmpStudents, dowOf, niceDate, todayStr } from '../lib/utils.js';

export default function Attendance() {
  const toast = useToast();
  const online = useOnline();
  const [sp, setSp] = useSearchParams();
  const date = sp.get('date') || todayStr();
  const sid = sp.get('session') || '';
  const [sessions, setSessions] = useState(null);
  const [students, setStudents] = useState([]);
  const [loadErr, setLoadErr] = useState('');
  const [marks, setMarks] = useState({});
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState('');
  const [notes, setNotes] = useState({});

  useEffect(() => {
    Promise.all([api.get('/sessions'), api.get('/students')])
      .then(([a, b]) => { setSessions(a); setStudents(b); })
      .catch((e) => { setLoadErr(e.message); setSessions([]); });
  }, []);

  const options = useMemo(() => (sessions || []).filter((s) => (s.date ? s.date === date : s.dayOfWeek === dowOf(date))).sort((a, b) => a.startTime.localeCompare(b.startTime)), [sessions, date]);
  const session = options.find((s) => s._id === sid);
  const roster = useMemo(() => session ? students.filter((s) => s.grade === session.grade && s.section === session.section).sort(cmpStudents) : [], [students, session]);

  // Load the register: a copy saved on this device but not yet synced wins; otherwise ask the server
  useEffect(() => {
    if (!session) { setMarks({}); return; }
    let alive = true;
    setLoadingSheet(true); setNotes({});
    (async () => {
      const local = api.getLocalSheet ? api.getLocalSheet(`${session._id}|${date}`) : null;
      let recs = {};
      if (local && !local.synced) recs = local.records;
      else {
        try { recs = (await api.get(`/attendance/sheet?session=${session._id}&date=${date}`)).records || {}; }
        catch { recs = local?.records || {}; }
      }
      if (alive) { setMarks(recs); setDirty(false); setLoadingSheet(false); }
    })();
    return () => { alive = false; };
  }, [session?._id, date]);

  const setParam = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }); };
  const mark = (id, status) => { setMarks((m) => ({ ...m, [id]: { ...m[id], status: m[id]?.status === status ? '' : status } })); setDirty(true); };
  const setNote = (id, note) => { setMarks((m) => ({ ...m, [id]: { ...m[id], note } })); setDirty(true); };
  const markAll = (status) => { setMarks((m) => Object.fromEntries(roster.map((s) => [s._id, { ...m[s._id], status }]))); setDirty(true); };

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, excused: 0, none: 0 };
    roster.forEach((s) => { const k = marks[s._id]?.status; k ? c[k]++ : c.none++; });
    return c;
  }, [roster, marks]);

  const save = async () => {
    const records = roster.filter((s) => marks[s._id]?.status).map((s) => ({ student: s._id, status: marks[s._id].status, note: marks[s._id].note || '' }));
    if (!records.length) return toast('Mark at least one student first', 'error');
    setSaving(true);
    try {
      const r = await api.saveAttendance({ sessionId: session._id, date, records });
      setDirty(false);
      r.queued ? toast('Saved on this device. It will sync when you are back online.', 'info') : toast('Attendance saved');
    } catch (e) { toast(e.message, 'error'); }
    setSaving(false);
  };

  if (!sessions) return <Spinner />;
  const shown = roster.filter((s) => !q.trim() || s.name.toLowerCase().includes(q.trim().toLowerCase()) || s.studentId.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <PageHeader title="Take attendance" subtitle={niceDate(date)} />
      {loadErr && <p className="mb-3 rounded-lg bg-sol-50 p-3 text-sm text-sol-600 dark:bg-sol-600/20 dark:text-sol-300">{loadErr}</p>}

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-[auto_1fr]">
        <div>
          <label className="label" htmlFor="d">Date</label>
          <div className="flex gap-1">
            <button className="btn-ghost !px-3" onClick={() => setParam('date', addDays(date, -1))} aria-label="Previous day">‹</button>
            <input id="d" type="date" className="input" value={date} onChange={(e) => e.target.value && setSp({ date: e.target.value })} />
            <button className="btn-ghost !px-3" onClick={() => setParam('date', addDays(date, 1))} aria-label="Next day">›</button>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="s">Session</label>
          <select id="s" className="input" value={session?._id || ''} onChange={(e) => setParam('session', e.target.value)}>
            <option value="">{options.length ? 'Choose a session' : 'No sessions on this day'}</option>
            {options.map((s) => <option key={s._id} value={s._id}>{s.startTime} · {s.subject} · {classLabel(s.grade, s.section)} ({TYPE[s.type]})</option>)}
          </select>
        </div>
      </div>

      {!session ? (
        <div className="card"><Empty icon={CalendarX2} title={options.length ? 'Choose a session' : 'Nothing scheduled'}>
          {options.length ? 'Pick the lesson or ICT Lab session you are teaching.' : <>Add sessions for this day in the <Link className="link" to="/schedule">weekly schedule</Link>.</>}
        </Empty></div>
      ) : loadingSheet ? <Spinner label="Opening register" /> : (
        <>
          <div className="card mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 p-4">
            <div className="mr-auto">
              <div className="font-serif text-xl font-semibold">{session.subject} · {classLabel(session.grade, session.section)}</div>
              <div className="text-sm text-ink-500">{TYPE[session.type]} · {session.location} · {session.startTime}–{session.endTime}</div>
            </div>
            {STATUS_KEYS.map((k) => <div key={k} className="text-center"><div className="text-xl font-semibold tabular-nums" style={{ color: STATUS[k].color }}>{counts[k]}</div><div className="text-xs text-ink-500">{STATUS[k].label}</div></div>)}
            <div className="text-center"><div className="text-xl font-semibold tabular-nums">{counts.none}</div><div className="text-xs text-ink-500">Unmarked</div></div>
          </div>

          {roster.length === 0 ? <div className="card"><Empty title="No students in this class">Import or add students to {classLabel(session.grade, session.section)} first.</Empty></div> : (
            <>
              <div className="mb-3 flex flex-wrap gap-2">
                <div className="relative min-w-[200px] flex-1"><Search size={16} className="absolute left-3 top-3 text-ink-400" /><input className="input pl-9" placeholder="Find a student" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a student" /></div>
                <button className="btn-ghost" onClick={() => markAll('present')}><CheckCheck size={16} /> Mark all present</button>
              </div>
              <ul className="card divide-y divide-ink-200 overflow-hidden dark:divide-ink-800">
                {shown.map((s, i) => {
                  const cur = marks[s._id] || {};
                  return (
                    <li key={s._id} className="px-3 py-2.5 sm:px-4">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <span className="w-6 text-right text-xs tabular-nums text-ink-400">{i + 1}</span>
                        <div className="min-w-0 flex-1 basis-40"><div className="truncate font-medium">{s.name}</div><div className="text-xs text-ink-500">{s.studentId}</div></div>
                        <div className="flex gap-1" role="group" aria-label={`Status for ${s.name}`}>
                          {STATUS_KEYS.map((k) => (
                            <button key={k} aria-pressed={cur.status === k} onClick={() => mark(s._id, k)}
                              className={`min-h-[40px] min-w-[40px] rounded-lg border px-2 text-sm font-semibold transition-colors sm:px-3 ${cur.status === k ? STATUS[k].on : 'border-ink-300 text-ink-600 hover:bg-ink-100 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800'}`}>
                              <span className="sm:hidden">{STATUS[k].short}</span><span className="hidden sm:inline">{STATUS[k].label}</span>
                            </button>
                          ))}
                          <button className={`btn-icon ${cur.note || notes[s._id] ? '!text-brand-600' : ''}`} onClick={() => setNotes((n) => ({ ...n, [s._id]: !n[s._id] }))} aria-label={`Note for ${s.name}`}><MessageSquare size={16} /></button>
                        </div>
                      </div>
                      {(notes[s._id] || cur.note) && <input className="input mt-2 sm:ml-9 sm:w-[calc(100%-2.25rem)]" placeholder="Note (optional)" maxLength={300} value={cur.note || ''} onChange={(e) => setNote(s._id, e.target.value)} />}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <div className="sticky bottom-0 -mx-3 mt-4 flex items-center justify-between gap-3 border-t border-ink-200 bg-ink-50/95 px-3 py-3 backdrop-blur dark:border-ink-800 dark:bg-ink-950/95 sm:mx-0 sm:rounded-xl sm:border">
            <span className="flex items-center gap-2 text-sm text-ink-500">
              {!online && <CloudOff size={16} />}{dirty ? 'Unsaved changes' : <><Check size={16} /> All changes saved</>}{!online && ' · offline'}
            </span>
            <button className="btn-primary" disabled={saving || !roster.length} onClick={save}>{saving && <Loader2 size={16} className="animate-spin" />} {online ? 'Save attendance' : 'Save on this device'}</button>
          </div>
        </>
      )}
    </>
  );
}
