'use client';
/* Play session hook (NGL-04): load view, countdown, actions, submit, result. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../../api.js';
import { toast } from '../../../utils/toast.js';

export function useSession(sessionId) {
  const [session, setSession] = useState(null);   // active session payload
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);      // submit response {result:{...}}
  const [busy, setBusy] = useState(false);
  const [stageMsg, setStageMsg] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const d = await api(`/games/session/${sessionId}`);
      if (mine !== seq.current) return;
      if (d.status === 'active') setSession(normalize(d));
      else setResult({ result: { outcome: d.outcome || d.status, score: d.score ?? 0, replay: true } });
    } catch (e) {
      if (mine === seq.current) setError(e.message || 'نشست بازی پیدا نشد.');
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  /** interactive action (flip/guess/probe/close) → merges fresh view */
  const act = useCallback(async (op, body = {}) => {
    setBusy(true);
    try {
      const d = await api(`/games/session/${sessionId}/action`, { method: 'POST', body: { op, ...body } });
      setSession((s) => (s ? { ...s, ...pickView(d) } : s));
      return d;
    } catch (e) {
      // NGL-07: a dropped connection must surface to the player, not die as an
      // unhandled rejection with no feedback. Callers get null and bail out.
      toast(e.message || 'ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.', 'err');
      return null;
    } finally { setBusy(false); }
  }, [sessionId]);

  /** final submit (once) or stage submit (adventure) */
  const submit = useCallback(async (answer = {}, stageIndex = null) => {
    setBusy(true);
    try {
      const path = stageIndex === null
        ? `/games/session/${sessionId}/submit`
        : `/games/session/${sessionId}/stage`;
      const body = stageIndex === null ? { ...answer } : { index: stageIndex, answer };
      const d = await api(path, { method: 'POST', body });
      const payload = d.result || d;
      if (payload.outcome != null) {
        // final (single game or last stage)
        setResult(payload);
        setSession(null);
      } else if (payload.stageResult) {
        // intermediate adventure stage update
        setStageMsg(payload.stageResult === 'correct' ? 'مرحله تمام شد ✓' : 'پاسخ اشتباه — یک جان رفت');
        setSession((v) => (v ? { ...v, stageIndex: payload.stage, lives: payload.lives, view: payload.next ?? v.view } : v));
        setTimeout(() => setStageMsg(''), 2600);
      } else {
        setResult(payload);
        setSession(null);
      }
      return payload;
    } catch (e) {
      toast(e.message || 'ثبت پاسخ ممکن نشد؛ اتصال را بررسی و دوباره تلاش کنید.', 'err');
      return null;
    } finally { setBusy(false); }
  }, [sessionId]);

  const elapsed = session ? now - (session.startedAt || now) : 0;
  const remaining = session?.deadline ? Math.max(0, session.deadline - now) : 0;
  const minRemaining = session?.minDurationMs && session.startedAt
    ? Math.max(0, session.minDurationMs - (now - session.startedAt)) : 0;

  return { session, setSession, loading, error, reload: load, act, submit, busy, result, setResult, stageMsg, now, remaining, elapsed, minRemaining };
}

/* adventure sessions carry an aggregate view {stages,...}; expose only the
   CURRENT stage view so sub-game components render the active stage. */
function normalize(d) {
  if (d.mode === 'stages' && d.view?.stages) {
    const idx = d.stageIndex ?? 0;
    return { ...d, total: d.view.stages.length, stagePoints: d.view.stagePoints, view: d.view.stages[idx] ?? null };
  }
  return d;
}

function pickView(d) {
  const out = {};
  if (d.view !== undefined) out.view = d.view;
  if (d.stageIndex !== undefined) out.stageIndex = d.stageIndex;
  if (d.lives !== undefined) out.lives = d.lives;
  if (d.total !== undefined) out.total = d.total;
  if (d.stagePoints !== undefined) out.stagePoints = d.stagePoints;
  return out;
}
