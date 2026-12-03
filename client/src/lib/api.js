// Offline-first API layer. Everything lives in localStorage:
//  - sta:db:*       full copy of students, schedule and recent attendance (downloaded by syncAll)
//  - sta:sheet:*    registers saved on this device (newest data wins over the downloaded copy)
//  - sta:queue      registers waiting to upload; flushed automatically when back online
//  - sta:cache:*    last copy of students / schedule / profile
// Offline, the dashboard, registers and reports are rebuilt from this data (see offline.js).
import { addDays, todayStr } from './utils.js';
import { buildDashboard, buildReport, buildSheet } from './offline.js';

const BASE = (import.meta.env.VITE_API_URL || '') + '/api';
const K = { token: 'sta:token', user: 'sta:user', queue: 'sta:queue', cache: 'sta:cache:', sheet: 'sta:sheet:', db: 'sta:db:' };
const CACHEABLE = ['/students', '/sessions', '/auth/me'];
const OFFLINE_MSG = 'You are offline and the offline data has not been downloaded yet. Connect to the internet once and it downloads automatically.';

const read = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? def; } catch { return def; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.warn('Local storage is full', e); return false; } };

const bus = new EventTarget();
const emit = () => bus.dispatchEvent(new Event('change'));
export const onChange = (fn) => { bus.addEventListener('change', fn); return () => bus.removeEventListener('change', fn); };

export const getToken = () => localStorage.getItem(K.token);
export const getUser = () => read(K.user, null);
export const setSession = (token, user) => { if (token) localStorage.setItem(K.token, token); write(K.user, user); };
export const clearSession = () => {
  localStorage.removeItem(K.token); localStorage.removeItem(K.user);
  Object.keys(localStorage).filter((k) => k.startsWith(K.cache) || k.startsWith(K.db)).forEach((k) => localStorage.removeItem(k));
};

async function raw(method, url, body) {
  const token = getToken();
  const res = await fetch(BASE + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !url.startsWith('/auth/login')) window.dispatchEvent(new Event('sta:unauthorized'));
    const e = new Error(data.message || 'Something went wrong'); e.status = res.status; throw e;
  }
  return data;
}

// ---- offline database ----
function allSheets() {
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(K.sheet)) continue;
    const [session, date] = k.slice(K.sheet.length).split('|');
    const v = read(k, null);
    if (v) out.push({ session, date, records: v.records || {}, synced: !!v.synced });
  }
  return out;
}
function loadDb() {
  const meta = read(K.db + 'meta', null);
  return meta ? { ...meta, students: read(K.db + 'students', []), sessions: read(K.db + 'sessions', []), records: read(K.db + 'records', []) } : null;
}
function offlineAnswer(url) {
  const db = loadDb();
  if (!db) return undefined;
  const [path, qs = ''] = url.split('?');
  const q = new URLSearchParams(qs);
  if (path === '/students') return db.students;
  if (path === '/sessions') return db.sessions;
  if (path === '/dashboard') return buildDashboard(db, allSheets(), q.get('date') || todayStr());
  if (path === '/attendance/sheet' && q.get('session') && q.get('date')) return buildSheet(db, allSheets(), q.get('session'), q.get('date'));
  if (path === '/reports' && q.get('from') && q.get('to'))
    return buildReport(db, allSheets(), { from: q.get('from'), to: q.get('to'), grade: q.get('grade'), section: q.get('section'), type: q.get('type') || 'all' });
  return undefined;
}

export function getSyncInfo() {
  const m = read(K.db + 'meta', null);
  return m ? { at: m.at, from: m.from, students: read(K.db + 'students', []).length, sessions: read(K.db + 'sessions', []).length, records: read(K.db + 'records', []).length } : null;
}

// Download everything needed to work offline. Call after sign-in, on reconnect and now and then.
async function syncAll() {
  if (!navigator.onLine || !getToken()) throw new Error('Connect to the internet to update the offline data.');
  const d = await raw('GET', '/sync');
  const save = (records, from) =>
    write(K.db + 'students', d.students) && write(K.db + 'sessions', d.sessions) && write(K.db + 'records', records) && write(K.db + 'meta', { at: Date.now(), from });
  let records = d.records, from = d.from;
  if (!save(records, from)) {            // device is short on space: keep only the last 45 days
    from = addDays(todayStr(), -45);
    records = records.filter((r) => r[1] >= from);
    if (!save(records, from)) throw new Error('This device has no storage space left for offline data.');
  }
  write(K.cache + '/students', d.students); write(K.cache + '/sessions', d.sessions);
  allSheets().filter((s) => s.synced).forEach((s) => localStorage.removeItem(`${K.sheet}${s.session}|${s.date}`)); // already in the download
  emit();
  return { students: d.students.length, sessions: d.sessions.length, records: records.length };
}

// GET: network first; offline it is answered from the data on this device
async function get(url) {
  try {
    const d = await raw('GET', url);
    if (CACHEABLE.includes(url)) write(K.cache + url, d);
    if ((url === '/students' || url === '/sessions') && read(K.db + 'meta', null)) write(K.db + url.slice(1), d);
    return d;
  } catch (e) {
    if (e.status) throw e;
    const off = offlineAnswer(url);
    if (off !== undefined) return off;
    const c = read(K.cache + url, undefined);
    if (c !== undefined) return c;
    throw new Error(OFFLINE_MSG);
  }
}
const mutate = (m) => async (url, body) => {
  try { return await raw(m, url, body); }
  catch (e) { if (!e.status) throw new Error('You are offline. This action needs an internet connection.'); throw e; }
};

// ---- Attendance: works offline ----
export const getLocalSheet = (key) => read(K.sheet + key, null);
export const queueSize = () => read(K.queue, []).length;

async function saveAttendance({ sessionId, date, records }) {
  const clientTime = Date.now();
  const key = `${sessionId}|${date}`;
  const body = { sessionId, date, records, clientTime };
  const map = Object.fromEntries(records.map((r) => [r.student, { status: r.status, note: r.note || '' }]));
  try {
    await raw('POST', '/attendance/bulk', body);
    write(K.sheet + key, { records: map, clientTime, synced: true }); emit();
    return { queued: false };
  } catch (e) {
    if (e.status) throw e; // server rejected it (validation, auth) - not an offline problem
    write(K.sheet + key, { records: map, clientTime, synced: false });
    write(K.queue, [...read(K.queue, []).filter((x) => x.key !== key), { key, url: '/attendance/bulk', body }]);
    emit();
    return { queued: true };
  }
}

let flushing = false;
async function flushQueue() {
  if (flushing || !navigator.onLine || !getToken()) return 0;
  flushing = true; let done = 0;
  try {
    for (const item of read(K.queue, [])) {
      const drop = () => write(K.queue, read(K.queue, []).filter((x) => !(x.key === item.key && x.body.clientTime === item.body.clientTime)));
      try {
        await raw('POST', item.url, item.body); done++;
        const sh = read(K.sheet + item.key, null);
        if (sh && sh.clientTime === item.body.clientTime) write(K.sheet + item.key, { ...sh, synced: true });
        drop();
      } catch (e) {
        if (!e.status || e.status === 401) break; // still offline / signed out: try later
        drop(); // server refused this item permanently (e.g. session deleted)
      }
    }
  } finally { flushing = false; emit(); }
  return done;
}

export const api = { get, post: mutate('POST'), put: mutate('PUT'), del: mutate('DELETE'), saveAttendance, flushQueue, syncAll, getSyncInfo, getLocalSheet };
