'use client';
/* Shared data hooks for the Game League (NGL-03). */
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../api.js';

/** One catalog+season+challenges bundle per mount (api.js dedupes concurrent GETs). */
export function useLeague() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    setError('');
    try {
      const d = await api('/games');
      if (mine === seq.current) setData(d);
    } catch (e) {
      if (mine === seq.current) setError(e.message || 'دریافت اطلاعات لیگ ممکن نشد.');
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  return { ...data, loading, error, reload: load };
}

export function useHistory() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try { setData(await api('/games/history')); setError(''); }
    catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  return { ...data, error, reload: load };
}
