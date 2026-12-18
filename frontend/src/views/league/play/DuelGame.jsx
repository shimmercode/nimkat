'use client';
/* Live duel (NGL-04): queue → waiting → timed ordered answers → result. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from '../../../routing/navigation';
import { api } from '../../../api.js';
import { toast } from '../../../utils/toast.js';
import { faNum } from '../../../utils/fa.js';
import { Skeleton, ErrorBox, Countdown } from '../ui.jsx';
import { IconSwords, IconBolt, IconArrowBack, IconTrophy } from '../icons.jsx';

export default function DuelGame() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState('boot'); // boot|queue|waiting|play|finished|error
  const [duel, setDuel] = useState(null);
  const [error, setError] = useState('');
  const [queued, setQueued] = useState(false);
  const [myUid, setMyUid] = useState(null);
  const lastAnswerAt = useRef(0);
  const [cooldown, setCooldown] = useState(0);
  const [sel, setSel] = useState(null);
  const [answered, setAnswered] = useState(false);

  const loadMe = useCallback(async () => {
    try { const me = await api('/auth/me'); setMyUid(me.user?.id ?? null); } catch { /* ignore */ }
  }, []);

  const loadDuel = useCallback(async (id) => {
    try {
      const d = await api(`/games/duels/${id}`);
      setDuel(d);
      if (d.state === 'finished') setPhase('finished');
      else setPhase('play');
      return d;
    } catch (e) { setError(e.message); setPhase('error'); return null; }
  }, []);

  const boot = useCallback(async () => {
    await loadMe();
    try {
      const c = await api('/games');
      if (c.duel?.active) { await loadDuel(c.duel.active); return; }
      if (c.duel?.queued) { setQueued(true); setPhase('waiting'); await pollQueue(); return; }
      setPhase('queue');
    } catch (e) { setError(e.message); setPhase('error'); }
  }, []); // eslint-disable-line

  const pollQueue = async () => {
    // queued → an opponent matched when duel.active appears
    try {
      const c = await api('/games');
      if (c.duel?.active) { await loadDuel(c.duel.active); return true; }
      setQueued(true);
      return false;
    } catch { return false; }
  };

  useEffect(() => { boot(); }, [boot]);

  // waiting loop
  useEffect(() => {
    if (phase !== 'waiting') return;
    const t = setInterval(async () => {
      const ok = await pollQueue();
      if (ok) clearInterval(t);
    }, 2500);
    return () => clearInterval(t);
  }, [phase]); // eslint-disable-line

  // play loop: refresh duel state
  useEffect(() => {
    if (phase !== 'play' || !duel?.id) return;
    const t = setInterval(() => loadDuel(duel.id), 2000);
    return () => clearInterval(t);
  }, [phase, duel?.id]); // eslint-disable-line

  // answer cooldown (server enforces ≥1.5s between answers)
  useEffect(() => {
    if (!cooldown) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 100)), 100);
    return () => clearInterval(t);
  }, [cooldown > 0]); // eslint-disable-line

  const queue = async () => {
    try {
      setPhase('waiting');
      const d = await api('/games/duels/queue', { method: 'POST', body: {} });
      if (d.duelId) { setDuel({ id: d.duelId }); await loadDuel(d.duelId); }
      else setQueued(true);
    } catch (e) { toast(e.message || 'ورود به صف ممکن نشد.', 'err'); setPhase('queue'); }
  };

  const answer = async () => {
    if (sel == null || !duel || answered || cooldown > 0) return;
    try {
      const d = await api(`/games/duels/${duel.id}/answer`, { method: 'POST', body: { questionIndex: nextIndex(duel), answer: sel } });
      lastAnswerAt.current = Date.now();
      setCooldown(1500);
      setAnswered(true);
      setSel(null);
      setTimeout(() => setAnswered(false), 400);
      await loadDuel(duel.id);
      if (d.correct) toast('پاسخ درست ✓', 'ok');
    } catch (e) { toast(e.message || 'ثبت پاسخ ممکن نشد.', 'err'); }
  };

  /* ---------- render ---------- */
  if (phase === 'boot') return <Skeleton h={320} />;
  if (phase === 'error') return <ErrorBox error={error} retry={boot} />;

  if (phase === 'queue') return (
    <div className="lg-center lg-rise">
      <div className="lg-duel-ico"><IconSwords style={{ width: 46, height: 46 }} /></div>
      <h1 className="lg-h1" style={{ textAlign: 'center' }}>دوئل دانشی</h1>
      <p className="lg-sub" style={{ maxWidth: 460, margin: '8px auto 18px', textAlign: 'center' }}>
        پنج پرسش، پاسخ‌های زمان‌دار و ترتیبی؛ برنده ۱۰۰٪ و بازنده ۳۰٪ امتیاز سهم می‌گیرد.
        حریف با نام مستعار دیده می‌شود.
      </p>
      <button className="lg-btn lg sunny" onClick={queue}><IconBolt style={{ width: 17, height: 17 }} /> ورود به صف رقابت</button>
      <div style={{ marginTop: 14 }}>
        <button className="lg-btn ghost sm" onClick={() => navigate('/league/games')}><IconArrowBack style={{ width: 13, height: 13, transform: 'scaleX(-1)' }} /> بازگشت</button>
      </div>
    </div>
  );

  if (phase === 'waiting') return (
    <div className="lg-center lg-rise">
      <div className="lg-duel-ico pulse"><IconSwords style={{ width: 46, height: 46 }} /></div>
      <h2 className="lg-h2" style={{ textAlign: 'center' }}>در صف رقابت…</h2>
      <p className="lg-sub" style={{ textAlign: 'center' }}>منتظر حریف می‌مانیم؛ به‌محض پیداشدن، بازی شروع می‌شود.</p>
      <div className="lg-wait-dots"><i /><i /><i /></div>
      <button className="lg-btn ghost sm" style={{ marginTop: 16 }} onClick={() => navigate('/league/games')}>انصراف و بازگشت</button>
    </div>
  );

  if (phase === 'finished' && duel) {
    const iWon = duel.winnerId != null && duel.winnerId === myUid;
    const tie = duel.winnerId == null;
    return (
      <div className="lg-result lg-rise">
        <div className={`lg-result-badge ${iWon ? 'won' : 'lost'}`}>{iWon ? <IconTrophy style={{ width: 42, height: 42 }} /> : <IconSwords style={{ width: 42, height: 42 }} />}</div>
        <h1 className="lg-h1" style={{ textAlign: 'center' }}>{tie ? 'مساوی شد!' : iWon ? 'بردی!' : 'این دوئل را واگذار کردی'}</h1>
        <div className="lg-hero-stats" style={{ justifyContent: 'center', marginTop: 16 }}>
          <div className="lg-stat" style={{ minWidth: 140 }}>
            <div className="lg-stat-label">پاسخ‌های درست من</div>
            <div className="lg-stat-value v-cyan">{faNum(duel.mine?.correct ?? 0)} از {faNum(duel.questions?.length ?? 5)}</div>
          </div>
          <div className="lg-stat" style={{ minWidth: 140 }}>
            <div className="lg-stat-label">امتیاز من / حریف</div>
            <div className="lg-stat-value v-gold" style={{ fontSize: 20 }}>{faNum(duel.mine?.score ?? 0)} / {faNum(duel.opponent?.score ?? 0)}</div>
          </div>
        </div>
        <p className="lg-sub" style={{ textAlign: 'center', marginTop: 12 }}>پاداش دوئل به‌صورت خودکار در حساب نیمکلاپ ثبت شد.</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18, flexWrap: 'wrap' }}>
          <button className="lg-btn lg sunny" onClick={() => setPhase('queue')}>رقابت دوباره</button>
          <button className="lg-btn lg ghost" onClick={() => navigate('/league/profile')}>تاریخچهٔ من</button>
        </div>
      </div>
    );
  }

  /* ---------- play ---------- */
  if (duel) {
    const mine = duel.mine || { answered: 0 };
    const nextIdx = nextIndex(duel);
    const q = (duel.questions || []).find((x) => x.index === nextIdx);
    const allDone = mine.answered >= (duel.questions?.length ?? 5);
    const floorOk = Date.now() - lastAnswerAt.current >= 1500 || lastAnswerAt.current === 0;
    return (
      <div className="lg-duel lg-rise">
        <div className="lg-mem-meta">
          <span>پرسش {faNum(Math.min((mine.answered ?? 0) + 1, duel.questions?.length ?? 5))} از {faNum(duel.questions?.length ?? 5)}</span>
          <span>درست: {faNum(mine.correct ?? 0)}</span>
          <span>حریف: {faNum(duel.opponent?.answered ?? 0)} پاسخ</span>
          <Countdown until={duel.deadline} compact />
        </div>

        {allDone ? (
          <div className="lg-center">
            <p className="lg-sub">همهٔ پرسش‌ها را زدی؛ منتظر پاسخ حریف…</p>
            <div className="lg-wait-dots"><i /><i /><i /></div>
          </div>
        ) : q ? (
          <>
            <div className="lg-duel-q lg-rise" key={q.index}>
              <p className="lg-duel-qt">{q.q}</p>
              <div className="lg-duel-opts">
                {q.o.map((o, i) => (
                  <button key={i} className={`lg-seq-btn${sel === i ? ' on' : ''}`} onClick={() => setSel(i)} disabled={answered || cooldown > 0}>{o}</button>
                ))}
              </div>
            </div>
            <button className="lg-btn lg sunny" style={{ width: '100%', marginTop: 14 }} onClick={answer}
              disabled={sel == null || answered || cooldown > 0 || !floorOk}>
              {cooldown > 0 ? `صبر… ${faNum(Math.ceil(cooldown / 1000))}ث` : answered ? 'ثبت شد ✓' : 'ثبت پاسخ'}
            </button>
          </>
        ) : <Skeleton h={160} />}
      </div>
    );
  }
  return <Skeleton h={300} />;
}

function nextIndex(duel) {
  const mine = duel.mine || {};
  const answers = mine.answers || [];
  // server enforces strict order: next = first unanswered index
  for (let i = 0; i < (duel.questions?.length ?? 5); i++) {
    if (!answers.some((a) => a.index === i)) return i;
  }
  return duel.questions?.length ?? 5;
}
