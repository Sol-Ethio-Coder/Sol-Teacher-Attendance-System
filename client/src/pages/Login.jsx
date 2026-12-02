import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context.jsx';
import Logo from '../components/Logo.jsx';
import Footer from '../components/Footer.jsx';
import InstallButton from '../components/InstallButton.jsx';

const DEMO = [['P', 'Abel Tesfaye', 'bg-emerald-600 text-white'], ['L', 'Hana Bekele', 'bg-sol-400 text-brand-950'], ['P', 'Dawit Alemu', 'bg-emerald-600 text-white'], ['A', 'Selam Girma', 'bg-rose-600 text-white'], ['E', 'Yonas Hailu', 'bg-sky-600 text-white']];

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await login(f.email, f.password); nav(loc.state?.from || '/', { replace: true }); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="flex min-h-screen flex-col">
      <div className="grid flex-1 lg:grid-cols-2">
        <section className="hidden flex-col justify-between bg-brand-950 p-12 text-white lg:flex">
          <div className="flex items-center gap-3"><Logo size={44} /><span className="font-serif text-lg font-semibold">Sol Teacher Attendance System</span></div>
          <div>
            <h1 className="max-w-md text-5xl font-semibold leading-[1.1]">The register, without the paper.</h1>
            <p className="mt-4 max-w-md text-brand-200">Take attendance in class or in the ICT Lab, even with no signal. Everything syncs when you reconnect.</p>
            <ul className="mt-8 max-w-sm divide-y divide-white/10 rounded-xl border border-white/10 bg-white/5">
              {DEMO.map(([k, n, c], i) => (
                <li key={n} className="flex items-center justify-between px-4 py-2.5 text-sm"><span>{n}</span><span className={`grid h-7 w-7 place-items-center rounded-md text-xs font-bold ${c}`}>{k}</span></li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-brand-300">Classroom lessons · ICT Lab sessions · Excel and PDF reports</p>
        </section>
        <section className="flex items-center justify-center p-6">
          <form onSubmit={submit} className="w-full max-w-sm">
            <div className="mb-6 flex items-center gap-3 lg:hidden"><Logo size={44} /><span className="font-serif text-lg font-semibold">Sol Teacher Attendance System</span></div>
            <h2 className="text-3xl font-semibold">Sign in</h2>
            <p className="mb-6 mt-1 text-sm text-ink-500">Use the account your administrator created. The first sign-in needs internet.</p>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" className="input mb-4" type="email" autoComplete="username" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            <label className="label" htmlFor="pw">Password</label>
            <input id="pw" className="input" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
            {err && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">{err}</p>}
            <button className="btn-primary mt-5 w-full" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />} Sign in</button>
            <div className="mt-3"><InstallButton className="btn-ghost w-full" /></div>
          </form>
        </section>
      </div>
      <Footer className="border-t border-ink-200 dark:border-ink-800" />
    </div>
  );
}
