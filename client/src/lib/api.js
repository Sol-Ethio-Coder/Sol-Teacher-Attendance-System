// Offline-first API layer. Everything is kept in localStorage:
//  - sta:cache:<url>  last good copy of every GET (students, sessions, dashboard...)
//  - sta:sheet:<session>|<date>  attendance saved on this device
//  - sta:queue  attendance waiting to be synced; flushed automatically when back online
import { todayStr } from './utils.js';

const BASE = (import.meta.env.VITE_API_URL || '') + '/api';
const K = { token: 'sta:token', user: 'sta:user', queue: 'sta:queue', cache: 'sta:cache:', sheet: 'sta:sheet:' };
const read = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? def; } catch { return def; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('Local storage is full', e); } };

const bus = new EventTarget();
const emit = () => bus.dispatchEvent(new Event('change'));
export const onChange = (fn) => { bus.addEventListener('change', fn); return () => bus.removeEventListener('change', fn); };

export const getToken = () => localStorage.getItem(K.token);
export const getUser = () => read(K.user, null);
export const setSession = (token, user) => { if (token) localStorage.setItem(K.token, token); write(K.user, user); };
export const clearSession = () => {
  localStorage.removeItem(K.token); localStorage.removeItem(K.user);
  Object.keys(localStorage).filter((k) => k.startsWith(K.cache)).forEach((k) => localStorage.removeItem(k));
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

// GET: network first, falls back to the copy on this device when offline
async function get(url) {
  try { const d = await raw('GET', url); write(K.cache + url, d); return d; }
  catch (e) {
    if (e.status) throw e;
    const c = read(K.cache + url, undefined);
    if (c !== undefined) return c;
    throw new Error('You are offline and this has not been saved on this device yet.');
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

// Pre-load what a teacher needs for the day so the app keeps working without internet
async function prefetch() {
  if (!navigator.onLine || !getToken()) return;
  const date = todayStr();
  try {
    await Promise.all([get('/students'), get('/sessions')]);
    const dash = await get(`/dashboard?date=${date}`);
    await Promise.all((dash.todaySessions || []).map((s) => get(`/attendance/sheet?session=${s._id}&date=${date}`)));
  } catch { /* offline or signed out */ }
}

export const api = { get, post: mutate("POST"), put: mutate("PUT"), del: mutate("DELETE"), saveAttendance, flushQueue, prefetch, getLocalSheet };
