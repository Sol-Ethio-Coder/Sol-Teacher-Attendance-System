import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { api } from '../lib/api.js';
import { Modal, useToast } from './ui.jsx';

const HEAD = { studentid: 'studentId', id: 'studentId', studentno: 'studentId', idnumber: 'studentId', studentnumber: 'studentId', name: 'name', fullname: 'name', studentname: 'name', grade: 'grade', class: 'grade', level: 'grade', section: 'section', sec: 'section', division: 'section' };
const norm = (h) => String(h).toLowerCase().replace(/[^a-z]/g, '');

async function readWorkbook(file) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
  let hi = -1, map = {};
  for (let i = 0; i < Math.min(rows.length, 6) && hi < 0; i++) {
    const m = {};
    rows[i].forEach((c, ci) => { const k = HEAD[norm(c)]; if (k && !(k in m)) m[k] = ci; });
    if (Object.keys(m).length >= 3) { hi = i; map = m; }
  }
  const missing = ['studentId', 'name', 'grade', 'section'].filter((k) => !(k in map));
  if (hi < 0 || missing.length) throw new Error(`Could not find the columns: Student ID, Name, Grade, Section${hi >= 0 ? ` (missing: ${missing.join(', ')})` : ''}. Download the template to see the expected layout.`);
  return rows.slice(hi + 1).map((r, i) => ({ row: hi + i + 2, studentId: String(r[map.studentId] ?? '').trim(), name: String(r[map.name] ?? '').replace(/\s+/g, ' ').trim(), grade: String(r[map.grade] ?? '').trim().replace(/^grade\s*/i, ''), section: String(r[map.section] ?? '').trim().toUpperCase() }))
    .filter((r) => r.studentId || r.name || r.grade || r.section);
}

function classify(rows, existingIds) {
  const seen = new Map();
  return rows.map((r) => {
    const missing = [!r.studentId && 'Student ID', !r.name && 'Name', !r.grade && 'Grade', !r.section && 'Section'].filter(Boolean);
    if (missing.length) return { ...r, state: 'invalid', note: `Missing ${missing.join(', ')}` };
    if (seen.has(r.studentId)) return { ...r, state: 'dup', note: `Same ID as row ${seen.get(r.studentId)}` };
    seen.set(r.studentId, r.row);
    return existingIds.has(r.studentId) ? { ...r, state: 'exists', note: 'Already saved' } : { ...r, state: 'new', note: 'Ready to import' };
  });
}

const STATE = {
  new: ['New', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'],
  exists: ['Already saved', 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'],
  dup: ['Duplicate in file', 'bg-sol-100 text-sol-600 dark:bg-sol-600/20 dark:text-sol-300'],
  invalid: ['Invalid', 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'],
};

export default function ImportStudents({ students, onClose, onDone }) {
  const toast = useToast();
  const input = useRef();
  const [rows, setRows] = useState(null);
  const [fileName, setFileName] = useState('');
  const [err, setErr] = useState('');
  const [mode, setMode] = useState('skip');
  const [tab, setTab] = useState('all');
  const [busy, setBusy] = useState(false);
  const existingIds = useMemo(() => new Set(students.map((s) => s.studentId)), [students]);

  const pick = async (file) => {
    if (!file) return;
    setErr(''); setBusy(true); setFileName(file.name);
    try { setRows(classify(await readWorkbook(file), existingIds)); }
    catch (e) { setRows(null); setErr(e.message || 'This file could not be read. Use an .xlsx file.'); }
    setBusy(false);
  };
  const count = (s) => rows.filter((r) => r.state === s).length;
  const toSave = rows ? rows.filter((r) => r.state === 'new' || (mode === 'update' && r.state === 'exists')) : [];
  const shown = rows ? (tab === 'all' ? rows : rows.filter((r) => r.state === tab)) : [];

  const save = async () => {
    setBusy(true);
    try {
      const r = await api.post('/students/bulk', { students: toSave, onDuplicate: mode });
      toast(`Imported ${r.created} new${r.updated ? `, updated ${r.updated}` : ''}${r.invalid.length ? `, ${r.invalid.length} rejected` : ''}`);
      onDone();
    } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };

  return (
    <Modal wide title="Import students from Excel" onClose={onClose}
      footer={rows ? (<>
        <button className="btn-ghost" onClick={() => { setRows(null); setFileName(''); }}>Choose another file</button>
        <button className="btn-primary" disabled={!toSave.length || busy} onClick={save}>{busy && <Loader2 size={16} className="animate-spin" />} Import {toSave.length} student{toSave.length === 1 ? '' : 's'}</button>
      </>) : <a className="btn-ghost" href="/sample-students-template.xlsx" download>Download template</a>}>
      {!rows ? (
        <div>
          <div role="button" tabIndex={0} onClick={() => input.current.click()} onKeyDown={(e) => e.key === 'Enter' && input.current.click()}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
            className="flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-ink-300 px-6 py-12 text-center hover:border-brand-500 dark:border-ink-700">
            {busy ? <Loader2 className="animate-spin" /> : <Upload className="text-brand-600" size={30} />}
            <p className="mt-3 font-semibold">Drop an .xlsx file here, or tap to choose</p>
            <p className="mt-1 text-sm text-ink-500">Columns: Student ID, Name, Grade, Section. You will see a preview before anything is saved.</p>
            <input ref={input} type="file" hidden accept=".xlsx,.xls,.csv" onChange={(e) => pick(e.target.files[0])} />
          </div>
          {err && <p role="alert" className="mt-3 flex gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300"><AlertTriangle size={18} className="shrink-0" /> {err}</p>}
        </div>
      ) : (
        <div>
          <p className="mb-3 flex items-center gap-2 text-sm text-ink-500"><FileSpreadsheet size={16} /> {fileName} · {rows.length} rows read</p>
          <div className="mb-3 flex flex-wrap gap-2">
            {[['all', `All (${rows.length})`], ...['new', 'exists', 'dup', 'invalid'].map((s) => [s, `${STATE[s][0]} (${count(s)})`])].map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${tab === k ? 'border-brand-700 bg-brand-700 text-white' : 'border-ink-300 dark:border-ink-700'}`}>{label}</button>
            ))}
          </div>
          {count('exists') > 0 && (
            <fieldset className="mb-3 flex flex-wrap items-center gap-4 rounded-lg bg-ink-100 p-3 text-sm dark:bg-ink-800">
              <legend className="sr-only">Students already saved</legend>
              <span className="flex items-center gap-1.5 font-medium"><Copy size={15} /> {count('exists')} already exist:</span>
              <label className="flex items-center gap-1.5"><input type="radio" checked={mode === 'skip'} onChange={() => setMode('skip')} /> Skip them</label>
              <label className="flex items-center gap-1.5"><input type="radio" checked={mode === 'update'} onChange={() => setMode('update')} /> Update their details</label>
            </fieldset>
          )}
          <div className="max-h-[45vh] overflow-auto rounded-lg border border-ink-200 dark:border-ink-800">
            <table className="w-full min-w-[560px]">
              <thead className="sticky top-0 bg-ink-100 dark:bg-ink-800"><tr><th className="th">Row</th><th className="th">Student ID</th><th className="th">Name</th><th className="th">Grade</th><th className="th">Section</th><th className="th">Check</th></tr></thead>
              <tbody className="divide-y divide-ink-200 dark:divide-ink-800">
                {shown.slice(0, 300).map((r) => (
                  <tr key={r.row}><td className="td text-ink-500">{r.row}</td><td className="td">{r.studentId}</td><td className="td">{r.name}</td><td className="td">{r.grade}</td><td className="td">{r.section}</td>
                    <td className="td"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATE[r.state][1]}`}>{STATE[r.state][0]}</span> <span className="text-xs text-ink-500">{r.state !== 'new' && r.note}</span></td></tr>
                ))}
              </tbody>
            </table>
            {shown.length > 300 && <p className="p-3 text-center text-xs text-ink-500">Showing the first 300 of {shown.length} rows. All valid rows will be imported.</p>}
          </div>
          {count('invalid') + count('dup') > 0 && <p className="mt-3 flex items-center gap-2 text-sm text-ink-500"><CheckCircle2 size={16} /> Invalid and duplicate rows are left out. Fix them in Excel and import again if needed.</p>}
        </div>
      )}
    </Modal>
  );
}
