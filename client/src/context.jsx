import { createContext, useContext, useEffect, useState } from 'react';
import { api, clearSession, getToken, getUser, setSession } from './lib/api.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getToken() ? getUser() : null);
  useEffect(() => {
    const h = () => { clearSession(); setUser(null); };
    window.addEventListener('sta:unauthorized', h);
    return () => window.removeEventListener('sta:unauthorized', h);
  }, []);
  useEffect(() => {
    if (user && navigator.onLine) api.get('/auth/me').then((u) => { setSession(null, u); setUser(u); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const login = async (email, password) => {
    const d = await api.post('/auth/login', { email, password });
    setSession(d.token, d.user); setUser(d.user);
  };
  const logout = () => { clearSession(); setUser(null); };
  return <AuthCtx.Provider value={{ user, login, logout }}>{children}</AuthCtx.Provider>;
}

const ThemeCtx = createContext(null);
export const useTheme = () => useContext(ThemeCtx);
export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('sta:theme');
    return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('sta:theme', dark ? 'dark' : 'light');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b231b' : '#12372c');
  }, [dark]);
  return <ThemeCtx.Provider value={{ dark, toggle: () => setDark((d) => !d) }}>{children}</ThemeCtx.Provider>;
}
