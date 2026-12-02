import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react';
import { STATUS } from '../lib/utils.js';

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const toast = useCallback((msg, type = 'success') => {
    const id = Math.random();
    setItems((x) => [...x, { id, msg, type }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4200);
  }, []);
  const icon = { success: CheckCircle2, error: XCircle, info: Info };
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-3 bottom-20 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:items-end" aria-live="polite">
        {items.map((t) => { const I = icon[t.type] || Info; return (
          <div key={t.id} className={`pointer-events-auto flex max-w-sm animate-pop items-start gap-2 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${t.type === 'error' ? 'bg-rose-700' : t.type === 'info' ? 'bg-ink-800' : 'bg-brand-700'}`}>
            <I size={18} className="mt-0.5 shrink-0" /> <span>{t.msg}</span>
          </div>); })}
      </div>
    </ToastCtx.Provider>
  );
}

export function Modal({ title, onClose, children, wide, footer }) {
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/60 p-0 animate-fade sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`card flex max-h-[92vh] w-full animate-pop flex-col rounded-b-none shadow-2xl sm:rounded-b-xl ${wide ? 'max-w-4xl' : 'max-w-lg'}`}>
        <div className="flex items-center justify-between border-b border-ink-200 px-5 py-3.5 dark:border-ink-800">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="btn-icon" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-ink-200 px-5 py-3 dark:border-ink-800">{footer}</div>}
      </div>
    </div>
  );
}

export const Spinner = ({ label = 'Loading' }) => (
  <div className="flex items-center justify-center gap-2 py-16 text-ink-500"><Loader2 className="animate-spin" size={20} /> {label}</div>
);

export const Empty = ({ icon: I, title, children }) => (
  <div className="flex flex-col items-center px-6 py-14 text-center">
    {I && <div className="mb-3 rounded-full bg-brand-50 p-3 text-brand-700 dark:bg-brand-900 dark:text-brand-200"><I size={24} /></div>}
    <p className="font-serif text-lg font-semibold">{title}</p>
    <p className="mt-1 max-w-sm text-sm text-ink-500">{children}</p>
  </div>
);

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>{subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}</div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

export const StatusBadge = ({ status }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[status].chip}`}>{STATUS[status].label}</span>
);

export const Field = ({ label, children, hint }) => (
  <label className="block"><span className="label">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-ink-500">{hint}</span>}</label>
);
