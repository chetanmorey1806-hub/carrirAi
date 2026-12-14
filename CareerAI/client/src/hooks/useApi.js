import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../services/api.js';

/** GET with loading and error state. Pass url = null to skip. */
export function useFetch(url, params) {
  const key = JSON.stringify(params ?? null);
  const [state, setState] = useState({ data: null, loading: Boolean(url), error: null });
  const latest = useRef(0);
  const load = useCallback(async () => {
    if (!url) return;
    const id = ++latest.current; // ignore out-of-order responses
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await api.get(url, JSON.parse(key) ?? undefined);
      if (id === latest.current) setState({ data, loading: false, error: null });
    } catch (error) {
      if (id === latest.current) setState((s) => ({ ...s, loading: false, error }));
    }
  }, [url, key]);
  useEffect(() => { load(); return () => { latest.current++; }; }, [load]);
  const setData = useCallback((v) => setState((s) => ({ ...s, data: typeof v === 'function' ? v(s.data) : v })), []);
  return { ...state, reload: load, setData };
}

/** Runs an action with a busy flag and an error toast. Returns undefined on failure. */
export function useAction() {
  const [busy, setBusy] = useState(null);
  const run = useCallback(async (fn, { success, key = true, setError } = {}) => {
    setBusy(key);
    try {
      const result = await fn();
      if (success) toast.success(success);
      return result ?? true;
    } catch (err) {
      if (setError && err.details) for (const [f, message] of Object.entries(err.details)) setError(f, { message });
      toast.error(err.message);
      return undefined;
    } finally { setBusy(null); }
  }, []);
  return { busy, run };
}
export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
