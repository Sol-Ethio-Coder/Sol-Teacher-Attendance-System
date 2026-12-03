import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { api } from '../lib/api.js';
import { Modal, useToast } from './ui.jsx';
import { DAY_NAMES, TYPE, classKey, classLabel } from '../lib/utils.js';

const HEAD = { day: 'day', weekday: 'day', start: 'start', starttime: 'start', from: 'start', end: 'end', endtime: 'end', to: 'end', grade: 'grade', class: 'grade', level: 'grade', section: 'section', sec: 'section', subject: 'subject', type: 'type', location: 'location', room: 'location' };
const norm = (h) => String(h).toLowerCase().replace(/[^a-z]/g, '');
const DAYS = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5 };

function toTime(v) {
  const m = String(v ?? '').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i);
  if (!m) return '';
  let h = +m[1]; const ap = m[3]?.toLowerCase();
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  return h > 23 || +m[2] > 59 ? '' : `${String(h).padStart(2, '0')}:${m[2]}`;
}

async function readSheet(file) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
  let hi = -1, map = {};
  for (let i = 0; i < Math.min(rows.length, 6) && hi < 0; i++) {
    const m = {};
    rows[i].forEach((c, ci) => { const k = HEAD[norm(c)]; if (k && !(k in m)) m[k] = ci; });
    if (['day', 'start', 'end', 'grade', 'section', 'subject'].every((k) => k in m)) { hi = i; map = m; }
  }
  if (hi < 0) throw new Error('Could not find the columns: Day, Start, End, Grade, Section, Subject (optional: Type, Location). Download the template to see the layout.');
  const g = (r, k) => (k in map ? String(r[map[k]] ?? '').trim() : '');
  return rows.slice(hi + 1).map((r, i) => {
    const type = /lab|ict lab/i.test(g(r, 'type')) ? 'ict_lab' : 'classroom';
    return { row: hi + i + 2, dayOfWeek: DAYS[g(r, 'day').slice(0, 3).toLowerCase()] || 0, dayText: g(r, 'day'), startTime: toTime(g(r, 'start')), endTime: toTime(g(r, 'end')), grade: g(r, 'grade').replace(/^grade\s*/i, ''), section: g(r, 'section').toUpperCase(), subject: g(r, 'subject'), type, location: g(r, 'location') || (type === 'ict_lab' ? 'ICT Lab' : 'Classroom') };
  }).filter((r) => r.dayText || r.subject || r.grade);
}

const STATE = {
  new: ['New', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'],
  exists: ['Already scheduled', 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'],
  invalid: ['Invalid', 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'],
};

export default function ImportSchedule({ sessions, students, onClose, onDone }) {
  const toast = useToast();
  const input = useRef();
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const have = useMemo(() => new Set(sessions.filter((s) => !s.date).map((s) => [s.grade, s.section, s.dayOfWeek, s.startTime, s.subject.toLowerCase()].join('|'))), [sessions]);
  const sizes = useMemo(() => { const m = new Map(); students.forEach((s) => m.set(classKey(s.grade, s.section), (m.get(classKey(s.grade, s.section)) || 0) + 1)); return m; }, [students]);

  const classify = (list) => { const seen = new Set(); return list.map((r) => {
    const bad = !r.dayOfWeek ? 'Day must be Monday to Friday' : !r.startTime || !r.endTime || r.startTime >= r.endTime ? 'Check the start and end times (e.g. 08:45)' : !r.grade || !r.section ? 'Grade and Section are required' : !r.subject ? 'Subject is required' : '';
    if (bad) return { ...r, state: 'invalid', note: bad };
    const k = [r.grade, r.section, r.dayOfWeek, r.startTime, r.subject.toLowerCase()].join('|');
    if (have.has(k) || seen.has(k)) return { ...r, state: 'exists', note: '' };
    seen.add(k);
    return { ...r, state: 'new', note: sizes.get(classKey(r.grade, r.section)) ? '' : 'No students in this class yet' };
  }); };

  const pick = async (file) => {
    if (!file) return;
    setErr(''); setBusy(true); setName(file.name);
    try { setRows(classify(await readSheet(file))); } catch (e) { setRows(null); setErr(e.message || 'This file could not be read.'); }
    setBusy(false);
  };
  const toSave = rows ? rows.filter((r) => r.state === 'new') : [];
  const save = async () => {
    setBusy(true);
    try {
      const r = await api.post('/sessions/bulk', { sessions: toSave.map(({ type, grade, section, subject, location, startTime, endTime, dayOfWeek }) => ({ type, grade, section, subject, location, startTime, endTime, dayOfWeek })) });
      toast(`Added ${r.created} sessions${r.skipped ? `, skipped ${r.skipped} existing` : ''}`); onDone();
    } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };

  return (
    <Modal wide title="Import schedule from Excel" onClose={onClose}
      footer={rows ? (<>
        <button className="btn-ghost" onClick={() => setRows(null)}>Choose another file</button>
        <button className="btn-primary" disabled={!toSave.length || busy} onClick={save}>{busy && <Loader2 size={16} className="animate-spin" />} Add {toSave.length} session{toSave.length === 1 ? '' : 's'}</button>
      </>) : <a className="btn-ghost" href="/sample-schedule-template.xlsx" download>Download template</a>}>
      {!rows ? (
        <div>
          <div role="button" tabIndex={0} onClick={() => input.current.click()} onKeyDown={(e) => e.key === 'Enter' && input.current.click()}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
            className="flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-ink-300 px-6 py-12 text-center hover:border-brand-500 dark:border-ink-700">
            {busy ? <Loader2 className="animate-spin" /> : <Upload className="text-brand-600" size={30} />}
            <p className="mt-3 font-semibold">Drop an .xlsx file here, or tap to choose</p>
            <p className="mt-1 text-sm text-ink-500">Columns: Day, Start, End, Grade, Section, Subject, Type (Classroom or ICT Lab), Location.</p>
            <input ref={input} type="file" hidden accept=".xlsx,.xls,.csv" onChange={(e) => pick(e.target.files[0])} />
          </div>
          {err && <p role="alert" className="mt-3 flex gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300"><AlertTriangle size={18} className="shrink-0" /> {err}</p>}
        </div>
      ) : (
        <div>
          <p className="mb-3 flex items-center gap-2 text-sm text-ink-500"><FileSpreadsheet size={16} /> {name} · {rows.length} rows · {toSave.length} new</p>
          <div className="max-h-[50vh] overflow-auto rounded-lg border border-ink-200 dark:border-ink-800">
            <table className="w-full min-w-[640px]">
              <thead className="sticky top-0 bg-ink-100 dark:bg-ink-800"><tr><th className="th">Day</th><th className="th">Time</th><th className="th">Class</th><th className="th">Subject</th><th className="th">Type</th><th className="th">Location</th><th className="th">Check</th></tr></thead>
              <tbody className="divide-y divide-ink-200 dark:divide-ink-800">
                {rows.map((r) => (
                  <tr key={r.row}><td className="td">{DAY_NAMES[r.dayOfWeek] || r.dayText}</td><td className="td tabular-nums">{r.startTime}–{r.endTime}</td><td className="td">{r.grade && r.section ? classLabel(r.grade, r.section) : ''}</td><td className="td">{r.subject}</td><td className="td">{TYPE[r.type]}</td><td className="td">{r.location}</td>
                    <td className="td"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATE[r.state][1]}`}>{STATE[r.state][0]}</span> <span className="text-xs text-ink-500">{r.note}</span></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}
