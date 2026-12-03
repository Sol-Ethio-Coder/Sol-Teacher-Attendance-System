import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { BarChart3, CalendarDays, CloudOff, ClipboardCheck, LayoutDashboard, LogOut, Menu, Moon, RefreshCw, ShieldCheck, Sun, Users, X } from 'lucide-react';
import { useAuth, useTheme } from '../context.jsx';
import { api } from '../lib/api.js';
import { useOnline, usePending, useSyncInfo } from '../lib/hooks.js';
import { useToast } from './ui.jsx';
import Logo from './Logo.jsx';
import Footer from './Footer.jsx';
import InstallButton from './InstallButton.jsx';

const NAV = [
  ['/', 'Dashboard', LayoutDashboard], ['/attendance', 'Attendance', ClipboardCheck], ['/students', 'Students', Users],
  ['/schedule', 'Schedule', CalendarDays], ['/reports', 'Reports', BarChart3],
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const online = useOnline();
  const pending = usePending();
  const toast = useToast();
  const [open, setOpen] = useState(false);

  const info = useSyncInfo();
  const [syncing, setSyncing] = useState(false);
  const busy = useRef(false);

  // Upload saved registers, then download the latest data so everything works offline
  const sync = async (manual = false) => {
    if (busy.current) return;
    busy.current = true; setSyncing(true);
    try {
      const sent = await api.flushQueue();
      if (sent) toast(`Uploaded ${sent} saved register${sent > 1 ? 's' : ''}`);
      const r = await api.syncAll();
      if (manual) toast(`Offline data ready: ${r.students} students, ${r.sessions} sessions, ${r.records} attendance records`);
    } catch (e) { if (manual) toast(e.message, 'error'); }
    busy.current = false; setSyncing(false);
  };

  useEffect(() => {
    sync();                                              // right after sign-in / opening the app
    const onOnline = () => sync();
    window.addEventListener('online', onOnline);
    const t = setInterval(() => api.flushQueue(), 30000); // push saved registers quickly
    const t2 = setInterval(() => sync(), 10 * 60 * 1000); // refresh the offline copy
    return () => { window.removeEventListener('online', onOnline); clearInterval(t); clearInterval(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const items = user.role === 'admin' ? [...NAV, ['/admin', 'Admin panel', ShieldCheck]] : NAV;
  const link = ({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'bg-sol-400 text-brand-950' : 'text-brand-100 hover:bg-white/10'}`;

  const side = (
    <div className="flex h-full flex-col bg-brand-950 text-white">
      <div className="flex items-center gap-3 px-5 py-5">
        <Logo size={40} />
        <div className="font-serif leading-tight"><div className="text-base font-semibold">Sol Teacher</div><div className="text-sm text-brand-200">Attendance System</div></div>
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {items.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'} className={link} onClick={() => setOpen(false)}><Icon size={18} />{label}</NavLink>)}
      </nav>
      <div className="m-3 rounded-lg bg-white/5 p-3 text-sm">
        <div className="truncate font-medium">{user.name}</div>
        <div className="truncate text-xs text-brand-200">{user.email} · {user.role}</div>
        <button onClick={logout} className="mt-2 flex items-center gap-2 text-xs font-semibold text-sol-300 hover:text-sol-200"><LogOut size={14} /> Sign out</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{side}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden animate-fade" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-ink-950/60" />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw]" onClick={(e) => e.stopPropagation()}>
            {side}<button className="absolute right-3 top-4 text-white" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button>
          </aside>
        </div>
      )}
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-ink-200 bg-white/90 px-3 py-2.5 backdrop-blur dark:border-ink-800 dark:bg-ink-900/90 sm:px-6" style={{ paddingTop: 'max(.625rem, env(safe-area-inset-top))' }}>
          <button className="btn-icon lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
          <div className="flex-1" />
          {!online && <span className="flex items-center gap-1.5 rounded-full bg-sol-100 px-3 py-1 text-xs font-semibold text-sol-600 dark:bg-sol-600/20 dark:text-sol-300"><CloudOff size={14} /> Offline mode</span>}
          {pending > 0 && (
            <button onClick={() => api.flushQueue()} className="flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-800 dark:bg-brand-900 dark:text-brand-100" title="Waiting to sync">
              <RefreshCw size={13} className={online ? 'animate-spin' : ''} /> {pending} to sync
            </button>
          )}
          <button onClick={() => sync(true)} disabled={!online || syncing} className="btn-ghost !min-h-[36px] !px-3" title={info ? `Offline data saved ${new Date(info.at).toLocaleString()}` : 'Download data for offline use'}>
            <RefreshCw size={15} className={syncing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">{syncing ? 'Syncing…' : info ? `Synced ${new Date(info.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Sync now'}</span>
          </button>
          <InstallButton className="btn-ghost !min-h-[36px] !px-3" />
          <button className="btn-icon" onClick={toggle} aria-label="Toggle dark mode">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 sm:px-6 sm:py-7"><Outlet /></main>
        <Footer className="border-t border-ink-200 dark:border-ink-800" />
      </div>
    </div>
  );
}
