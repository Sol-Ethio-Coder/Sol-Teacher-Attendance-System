import { useEffect, useState } from 'react';
import { api, onChange, queueSize } from './api.js';

export function useOnline() {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => {
    const u = () => setOn(true), d = () => setOn(false);
    window.addEventListener('online', u); window.addEventListener('offline', d);
    return () => { window.removeEventListener('online', u); window.removeEventListener('offline', d); };
  }, []);
  return on;
}

export function usePending() {
  const [n, setN] = useState(queueSize());
  useEffect(() => onChange(() => setN(queueSize())), []);
  return n;
}

// Install-to-home-screen (Android/desktop Chrome use the prompt; iOS needs Share > Add to Home Screen)
export function usePWAInstall() {
  const [evt, setEvt] = useState(window.__pwaPrompt || null);
  useEffect(() => {
    const h = (e) => { e.preventDefault(); window.__pwaPrompt = e; setEvt(e); };
    const done = () => { window.__pwaPrompt = null; setEvt(null); };
    window.addEventListener('beforeinstallprompt', h); window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('beforeinstallprompt', h); window.removeEventListener('appinstalled', done); };
  }, []);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone;
  const install = async () => { if (!evt) return; evt.prompt(); await evt.userChoice; window.__pwaPrompt = null; setEvt(null); };
  return { canInstall: !!evt && !standalone, ios, install };
}

export function useAsync(fn, deps) {
  const [state, set] = useState({ data: null, loading: true, error: '' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    set((s) => ({ ...s, loading: true, error: '' }));
    fn().then((data) => alive && set({ data, loading: false, error: '' }))
      .catch((e) => alive && set({ data: null, loading: false, error: e.message }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}

export function useSyncInfo() {
  const [info, setInfo] = useState(api.getSyncInfo());
  useEffect(() => onChange(() => setInfo(api.getSyncInfo())), []);
  return info;
}
