import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, loadToken, saveToken, setSessionExpiredHandler } from '../services/api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | offline

  const check = useCallback(async () => {
    setStatus('loading');
    await loadToken();
    try { setUser((await api.get('/auth/me')).user); setStatus('ready'); }
    catch (err) { setStatus(err.status === 401 ? 'ready' : 'offline'); }
  }, []);
  useEffect(() => {
    setSessionExpiredHandler(() => { setUser(null); saveToken(null); });
    check();
  }, [check]);

  const accept = useCallback(async (res) => { await saveToken(res.token); if (res.user) setUser(res.user); return res; }, []);
  const value = useMemo(() => ({
    user, status, retry: check, setUser, accept,
    login: async (body, admin) => accept(await api.post(admin ? '/auth/admin/login' : '/auth/login', body)),
    register: async (body) => accept(await api.post('/auth/register', body)),
    logout: async () => { await api.post('/auth/logout').catch(() => {}); await saveToken(null); setUser(null); },
  }), [user, status, check, accept]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
