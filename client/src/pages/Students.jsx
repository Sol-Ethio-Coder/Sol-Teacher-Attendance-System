import { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, Upload, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { Empty, Field, Modal, PageHeader, Spinner, useToast } from '../components/ui.jsx';
import ImportStudents from '../components/ImportStudents.jsx';
import { classKey, classLabel, cmpStudents, distinctClasses } from '../lib/utils.js';

const PER = 50;

function StudentForm({ student, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ studentId: '', name: '', grade: '', section: '', ...student });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const body = { studentId: f.studentId, name: f.name, grade: f.grade, section: f.section };
      student?._id ? await api.put(`/students/${student._id}`, body) : await api.post('/students', body);
      toast(student?._id ? 'Student updated' : 'Student added'); onSaved();
    } catch (x) { toast(x.message, 'error'); setBusy(false); }
  };
  return (
    <Modal title={student?._id ? 'Edit student' : 'Add student'} onClose={onClose}
      footer={<><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button form="sf" className="btn-primary" disabled={busy}>Save student</button></>}>
      <form id="sf" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Student ID"><input className="input" required value={f.studentId} onChange={set('studentId')} /></Field>
        <Field label="Full name"><input className="input" required value={f.name} onChange={set('name')} /></Field>
        <Field label="Grade"><input className="input" required placeholder="e.g. 9" value={f.grade} onChange={set('grade')} /></Field>
        <Field label="Section"><input className="input" required placeholder="e.g. A" value={f.section} onChange={set('section')} /></Field>
      </form>
    </Modal>
  );
}

export default function Students() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => api.get('/students'), []);
  const [q, setQ] = useState(''); const [cls, setCls] = useState(''); const [page, setPage] = useState(1);
  const [sel, setSel] = useState(new Set()); const [edit, setEdit] = useState(null); const [imp, setImp] = useState(false);
  const students = data || [];
  const classes = useMemo(() => distinctClasses(students), [students]);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return students.filter((s) => (!cls || classKey(s.grade, s.section) === cls) && (!t || s.name.toLowerCase().includes(t) || s.studentId.toLowerCase().includes(t))).sort(cmpStudents);
  }, [students, q, cls]);
  useEffect(() => setPage(1), [q, cls]);
  const pages = Math.max(1, Math.ceil(filtered.length / PER));
  const visible = filtered.slice((page - 1) * PER, page * PER);
  const allOn = visible.length > 0 && visible.every((s) => sel.has(s._id));

  const remove = async (ids, label) => {
    if (!confirm(`Delete ${label}? Their attendance records are deleted too. This cannot be undone.`)) return;
    try { await api.post('/students/bulk-delete', { ids }); toast('Deleted'); setSel(new Set()); reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <PageHeader title="Students" subtitle={`${students.length} students in ${classes.length} classes`}>
        <button className="btn-ghost" onClick={() => setImp(true)}><Upload size={16} /> Import Excel</button>
        <a className="btn-ghost" href="/sample-students-template.xlsx" download><Download size={16} /> Template</a>
        <button className="btn-primary" onClick={() => setEdit({})}><Plus size={16} /> Add student</button>
      </PageHeader>

      <div className="mb-3 flex flex-wrap gap-2">
        <button onClick={() => setCls('')} className={`rounded-full border px-3 py-1 text-sm font-medium ${!cls ? 'border-brand-700 bg-brand-700 text-white' : 'border-ink-300 dark:border-ink-700'}`}>All ({students.length})</button>
        {classes.map((c) => (
          <button key={c.key} onClick={() => setCls(cls === c.key ? '' : c.key)} className={`rounded-full border px-3 py-1 text-sm font-medium ${cls === c.key ? 'border-brand-700 bg-brand-700 text-white' : 'border-ink-300 dark:border-ink-700'}`}>{classLabel(c.grade, c.section)} ({c.count})</button>
        ))}
      </div>
      <div className="relative mb-3 max-w-md">
        <Search size={16} className="absolute left-3 top-3 text-ink-400" />
        <input className="input pl-9" placeholder="Search by name or student ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search students" />
      </div>
      {sel.size > 0 && (
        <div className="mb-3 flex items-center justify-between rounded-lg bg-brand-50 px-4 py-2 text-sm dark:bg-brand-900">
          <span>{sel.size} selected</span>
          <button className="font-semibold text-rose-600" onClick={() => remove([...sel], `${sel.size} students`)}>Delete selected</button>
        </div>
      )}

      <div className="card overflow-hidden">
        {loading ? <Spinner /> : error ? <Empty title="Could not load students">{error}</Empty> : students.length === 0 ? (
          <Empty icon={Users} title="No students yet">Import your class list from Excel, or add students one by one.</Empty>
        ) : filtered.length === 0 ? <Empty title="No matches">Try a different name, ID or class.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="bg-ink-100 dark:bg-ink-800"><tr>
                <th className="th w-10"><input type="checkbox" aria-label="Select all on this page" checked={allOn} onChange={() => setSel(allOn ? new Set() : new Set([...sel, ...visible.map((s) => s._id)]))} /></th>
                <th className="th">Student ID</th><th className="th">Name</th><th className="th">Class</th><th className="th w-24" />
              </tr></thead>
              <tbody className="divide-y divide-ink-200 dark:divide-ink-800">
                {visible.map((s) => (
                  <tr key={s._id} className="hover:bg-ink-50 dark:hover:bg-ink-800/50">
                    <td className="td"><input type="checkbox" aria-label={`Select ${s.name}`} checked={sel.has(s._id)} onChange={() => { const n = new Set(sel); n.has(s._id) ? n.delete(s._id) : n.add(s._id); setSel(n); }} /></td>
                    <td className="td tabular-nums text-ink-500">{s.studentId}</td><td className="td font-medium">{s.name}</td><td className="td">{classLabel(s.grade, s.section)}</td>
                    <td className="td"><div className="flex justify-end">
                      <button className="btn-icon" onClick={() => setEdit(s)} aria-label={`Edit ${s.name}`}><Pencil size={16} /></button>
                      <button className="btn-icon hover:!text-rose-600" onClick={() => remove([s._id], s.name)} aria-label={`Delete ${s.name}`}><Trash2 size={16} /></button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-ink-200 px-4 py-2 text-sm dark:border-ink-800">
            <span className="text-ink-500">Page {page} of {pages} · {filtered.length} students</span>
            <div className="flex gap-2"><button className="btn-ghost !min-h-[34px]" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><button className="btn-ghost !min-h-[34px]" disabled={page === pages} onClick={() => setPage(page + 1)}>Next</button></div>
          </div>
        )}
      </div>

      {edit && <StudentForm student={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {imp && <ImportStudents students={students} onClose={() => setImp(false)} onDone={() => { setImp(false); reload(); }} />}
    </>
  );
}
