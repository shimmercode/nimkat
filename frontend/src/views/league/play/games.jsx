'use client';
/* The eight standalone game renderers (NGL-04). Each implements its REAL
   mechanic against the server contract — nothing is decorative. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { faNum } from '../../../utils/fa.js';
import { GAME_GRADIENTS } from '../icons.jsx';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const toLatin = (s) => String(s).replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d))).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/* gate: submit button disabled until minDuration passes */
function useMinGate(s) {
  return s.minRemaining <= 0;
}

/* ============================ MATH ============================ */
export function MathGame({ s }) {
  const problems = s.session?.view?.problems || [];
  const [ans, setAns] = useState(() => problems.map(() => ''));
  useEffect(() => { setAns(problems.map(() => '')); }, [s.session?.view]); // eslint-disable-line
  const ready = useMinGate(s);
  const allFilled = ans.length === problems.length && ans.every((a) => a.trim() !== '');
  const submit = () => s.submit({ answers: ans.map((a) => Number(toLatin(a).replace(/[^\d-]/g, ''))) });
  const OP = { '+': '＋', '-': '−', '*': '×' };
  return (
    <div>
      <p className="lg-sub" style={{ marginBottom: 14 }}>هر مسئله را حل کن و پاسخ را وارد کن؛ {faNum(Math.ceil(problems.length * 0.6))} پاسخ درست برای برد لازم است.</p>
      <div className="lg-math-list">
        {problems.map((p, i) => (
          <div key={i} className="lg-math-row lg-rise" style={{ '--d': `${i * 0.05}s` }}>
            <span className="lg-math-q">{faNum(p.a)} {OP[p.op] || p.op} {faNum(p.b)} =</span>
            <input
              className="lg-input" inputMode="numeric" autoComplete="off" value={ans[i]}
              aria-label={`پاسخ مسئله ${i + 1}`}
              onChange={(e) => setAns((a) => a.map((v, j) => (j === i ? e.target.value : v)))}
            />
          </div>
        ))}
      </div>
      <button className="lg-btn lg sunny" style={{ width: '100%', marginTop: 16 }} disabled={s.busy || !allFilled || !ready} onClick={submit}>
        {s.busy ? 'در حال ثبت…' : !ready ? `صبر کن… ${faNum(Math.ceil(s.minRemaining / 1000))}ث` : allFilled ? 'ثبت پاسخ‌ها' : `هنوز ${faNum(ans.filter((a) => !a.trim()).length)} مسئله مانده`}
      </button>
    </div>
  );
}

/* ============================ MEMORY ============================ */
export function MemoryGame({ s }) {
  const view = s.session?.view || {};
  const cards = view.cardCount || 0;
  const matched = view.matched || [];
  const open = view.open || [];
  const faces = view.faces || {};
  const [holding, setHolding] = useState(null); // [a,b] mismatch display
  const [flash, setFlash] = useState(null);     // 'hit' | 'miss'
  const autoRef = useRef(false);
  const allMatched = cards > 0 && matched.length >= cards;

  const flip = async (i) => {
    if (s.busy || holding || matched.includes(i) || open.includes(i)) return;
    const d = await s.act('flip', { index: i });
    if (!d) return; // network error already toasted
    const f = d.flip;
    if (f && f.hit === false && f.pair) {
      setHolding(f.pair); setFlash('miss');
      setTimeout(async () => { setHolding(null); setFlash(null); await s.act('close'); }, 1000);
    } else if (f && f.hit === true) { setFlash('hit'); setTimeout(() => setFlash(null), 450); }
  };

  // auto-submit when every pair is found and the min-duration gate is open —
  // keyed on minRemaining (a flip-time closure goes stale and never fires)
  useEffect(() => {
    if (allMatched && !autoRef.current && s.minRemaining <= 0) {
      autoRef.current = true;
      s.submit({});
    }
  }, [allMatched, s.minRemaining]); // eslint-disable-line

  const cols = cards <= 8 ? 4 : cards <= 12 ? 4 : 4;
  return (
    <div>
      <div className="lg-mem-meta">
        <span>جفت‌ها: {faNum(view.pairs || 0)}</span>
        <span>حرکات: {faNum(view.movesUsed || 0)}</span>
        <span>پیداشده: {faNum(matched.length / 2)} از {faNum(view.pairs || 0)}</span>
      </div>
      <div className="lg-mem-grid" style={{ '--cols': cols }}>
        {Array.from({ length: cards }, (_, i) => {
          const isMatched = matched.includes(i);
          const isOpen = open.includes(i) || (holding && holding.includes(i));
          const face = faces[i];
          return (
            <button
              key={i}
              className={`lg-card3d${isMatched ? ' matched' : ''}${isOpen ? ' open' : ''}${flash === 'miss' && holding?.includes(i) ? ' miss' : flash === 'hit' && (open.includes(i) || holding?.includes(i)) ? ' hit' : ''}`}
              onClick={() => flip(i)}
              disabled={isMatched || isOpen || !!holding || s.busy}
              aria-label={isMatched ? 'خانه پیداشده' : isOpen ? 'کارت باز' : 'کارت بسته'}
            >
              <span className="lg-card-face back">?</span>
              <span className="lg-card-face front">{isOpen || isMatched ? (face || '؟') : ''}</span>
            </button>
          );
        })}
      </div>
      {matched.length === cards && (
        <p className="lg-sub" style={{ textAlign: 'center', marginTop: 12, color: 'var(--lg-lime)' }}>
          همهٔ جفت‌ها پیدا شد!{s.minRemaining > 0 ? ` ثبت در ${faNum(Math.ceil(s.minRemaining / 1000))}ث…` : ' در حال ثبت…'}
        </p>
      )}
      {!matched.length && (view.movesUsed || 0) === 0 && (
        <p className="lg-sub" style={{ textAlign: 'center', marginTop: 10 }}>دو کارت بزن تا جفت‌ها را پیدا کنی — کارت‌ها بعد از دیدن برمی‌گردند.</p>
      )}
    </div>
  );
}

/* ============================ REACTION ============================ */
export function ReactionGame({ s }) {
  const view = s.session?.view || {};
  const rounds = view.rounds || 5;
  const targetMs = view.targetMs || 500;
  const windowMs = view.windowMs || 2500;
  const [phase, setPhase] = useState('idle'); // idle|wait|ready|show|done
  const [results, setResults] = useState([]);
  const [lastRt, setLastRt] = useState(null);
  const shownAt = useRef(0);
  const timer = useRef(null);
  const doneRef = useRef(false);

  const nextRound = (idx) => {
    setPhase('wait');
    const delay = 600 + Math.random() * 1200;
    timer.current = setTimeout(() => {
      shownAt.current = performance.now();
      setPhase('ready');
      timer.current = setTimeout(() => {
        // missed window → record full window (slow)
        setResults((r) => {
          if (r.length > idx) return r;
          setLastRt({ rt: windowMs, hit: false, idx });
          setPhase('show');
          return [...r, { rtMs: windowMs }];
        });
      }, windowMs);
    }, delay);
  };

  const start = () => { setResults([]); setLastRt(null); doneRef.current = false; nextRound(0); };

  const tap = () => {
    if (phase !== 'ready') return;
    clearTimeout(timer.current);
    const rt = Math.round(performance.now() - shownAt.current);
    if (rt < 100) { // false start — ignore, re-wait
      setPhase('show'); setLastRt({ rt: 0, hit: false, early: true });
      setTimeout(() => nextRound(results.length), 700);
      return;
    }
    const hit = rt <= targetMs;
    const nr = [...results, { rtMs: Math.min(rt, windowMs) }];
    setResults(nr); setLastRt({ rt, hit, idx: nr.length - 1 }); setPhase('show');
    if (nr.length >= rounds) {
      setTimeout(() => setPhase('done'), 600);
    } else {
      setTimeout(() => nextRound(nr.length), 900);
    }
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (phase === 'done' && !doneRef.current && s.minRemaining <= 0) {
      doneRef.current = true;
      s.submit({ reactions: results });
    }
  }, [phase, s.minRemaining]); // eslint-disable-line

  if (phase === 'idle') return (
    <div className="lg-center">
      <p className="lg-sub" style={{ maxWidth: 440, margin: '0 auto 16px' }}>
        {faNum(rounds)} راند؛ هر بار که دایره روشن شد <b style={{ color: 'var(--lg-cyan)' }}>فوری بزن</b>.
        هدف هر واکنش: کمتر از {faNum(targetMs)} میلی‌ثانیه. {faNum(Math.ceil(rounds * 0.6))} واکنش سریع برای برد کافی است.
      </p>
      <button className="lg-btn lg sunny" onClick={start}>شروع راند اول</button>
    </div>
  );

  const idx = results.length;
  return (
    <div className="lg-center">
      <div className="lg-react-meta">راند {faNum(Math.min(idx + 1, rounds))} از {faNum(rounds)} · واکنش‌های سریع: {faNum(results.filter((r) => r.rtMs <= targetMs).length)}</div>
      <div
        className={`lg-react-zone ${phase}`}
        onClick={tap}
        role="button" tabIndex={0}
        onKeyDown={(e) => e.code === 'Space' && tap()}
        aria-label={phase === 'ready' ? 'بزن!' : 'صبر کن'}
      >
        {phase === 'wait' && <span className="lg-react-hint">صبر…</span>}
        {phase === 'ready' && <span className="lg-react-hint big">بزن!</span>}
        {phase === 'show' && lastRt && (
          <span className="lg-react-hint">
            {lastRt.early ? 'خیلی زود زدی!' : faNum(lastRt.rt) + ' میلی‌ثانیه'}
            <small>{lastRt.hit ? '✅ سریع' : 'در حد هدف نبود'}</small>
          </span>
        )}
      </div>
      {phase === 'done' && <p className="lg-sub" style={{ color: 'var(--lg-lime)' }}>همهٔ راندها ثبت شد…{s.minRemaining > 0 ? ` (${faNum(Math.ceil(s.minRemaining / 1000))}ث)` : ''}</p>}
    </div>
  );
}

/* ============================ PUZZLE ============================ */
export function PuzzleGame({ s }) {
  const view = s.session?.view || {};
  const n = view.n || 3;
  const [tiles, setTiles] = useState(view.initial || []);
  const [moves, setMoves] = useState([]);
  useEffect(() => { setTiles(view.initial || []); setMoves([]); }, [s.session?.view]); // eslint-disable-line
  const ready = useMinGate(s);
  const goal = useMemo(() => [...Array(n * n - 1).keys()].map((i) => i + 1).concat(0), [n]);
  const won = tiles.length && tiles.every((v, i) => v === goal[i]);

  const click = (pos) => {
    const z = tiles.indexOf(0);
    const zr = Math.floor(z / n), zc = z % n, pr = Math.floor(pos / n), pc = pos % n;
    const dr = pr - zr, dc = pc - zc;
    if (Math.abs(dr) + Math.abs(dc) !== 1) return;
    // direction of BLANK movement: tile above blank → blank moves up (0), right (1), down (2), left (3)
    const dir = dr === -1 ? 0 : dc === 1 ? 1 : dr === 1 ? 2 : 3;
    const t = [...tiles]; [t[z], t[pos]] = [t[pos], t[z]];
    setTiles(t); setMoves((m) => [...m, dir]);
  };
  const reset = () => { setTiles(view.initial || []); setMoves([]); };

  const submit = () => s.submit({ moves });
  return (
    <div>
      <div className="lg-mem-meta">
        <span>حرکات: {faNum(moves.length)}</span>
        <span>هدف: چیدمان {faNum(1)} تا {faNum(n * n - 1)} و خانهٔ خالی آخر</span>
      </div>
      <div className="lg-puzzle" style={{ '--n': n }}>
        {tiles.map((v, pos) => (
          <button key={pos} className={`lg-puzzle-tile${v === 0 ? ' blank' : ''}${won ? ' done' : ''}`} onClick={() => click(pos)} disabled={v === 0 || won}>
            {v === 0 ? '' : faNum(v)}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
        <button className="lg-btn ghost" onClick={reset} disabled={s.busy || !moves.length}>بازنشانی</button>
        <button className="lg-btn sunny" style={{ flex: 1 }} disabled={s.busy || !ready || (!moves.length && !won)} onClick={submit}>
          {won ? (ready ? 'ثبت چیدمان' : `صبر… ${faNum(Math.ceil(s.minRemaining / 1000))}ث`) : 'ثبت وضعیت فعلی'}
        </button>
      </div>
    </div>
  );
}

/* ============================ WORD ============================ */
export function WordGame({ s }) {
  const view = s.session?.view || {};
  const len = view.len || 0;
  const alphabet = [...(view.alphabet || '')];
  const guesses = view.guesses || [];
  const revealed = view.revealed || [];
  const wrongCount = view.wrongCount || 0;
  const maxWrong = view.maxWrong || 5;
  const solved = !!view.solved;
  const lost = wrongCount > maxWrong && !solved;
  const autoRef = useRef(false);

  useEffect(() => {
    if ((solved || lost) && !autoRef.current && s.minRemaining <= 0) {
      autoRef.current = true;
      s.submit({});
    }
  }, [solved, lost, s.minRemaining]); // eslint-disable-line

  const guess = (ch) => { if (!s.busy && !guesses.includes(ch) && !solved && !lost) s.act('guess', { letter: ch }); };

  return (
    <div>
      <div className="lg-word-hint">راهنما: <b>{view.hint || '—'}</b></div>
      <div className="lg-word-slots">
        {Array.from({ length: len }, (_, i) => (
          <span key={i} className={`lg-word-slot${revealed.includes(i) ? ' on' : ''}`}>
            {(view.board || [])[i] || ''}
          </span>
        ))}
      </div>
      <div className="lg-word-meta">
        <span>حدس اشتباه: <b style={{ color: wrongCount > maxWrong ? 'var(--lg-red)' : 'var(--lg-orange)' }}>{faNum(wrongCount)} از {faNum(maxWrong)}</b></span>
        <span>{solved ? '✅ کلمه کشف شد' : lost ? '❌ سقف اشتباه تمام شد' : `${faNum(guesses.length)} حرف زده شده`}</span>
      </div>
      <div className="lg-word-alpha">
        {alphabet.map((ch) => {
          const used = guesses.includes(ch);
          const bad = used && !(view.board || []).includes(ch);
          return (
            <button key={ch} className={`lg-alpha${used ? ' used' : ''}${bad ? ' bad' : ''}${used && !bad ? ' good' : ''}`} onClick={() => guess(ch)} disabled={used || s.busy || solved || lost}>
              {ch}
            </button>
          );
        })}
      </div>
      {(solved || lost) && <p className="lg-sub" style={{ textAlign: 'center', color: solved ? 'var(--lg-lime)' : 'var(--lg-red)' }}>
        {solved ? 'آفرین!' : 'این دور تمام شد.'} {s.minRemaining > 0 ? `(${faNum(Math.ceil(s.minRemaining / 1000))}ث تا ثبت معتبر)` : 'در حال ثبت…'}
      </p>}
    </div>
  );
}
/* ============================ LOGIC ============================ */
export function LogicGame({ s }) {
  const view = s.session?.view || {};
  const colors = view.colors || 6;
  const len = view.len || 4;
  const maxTries = view.maxTries || 8;
  const tries = view.tries || [];
  const [code, setCode] = useState([]);
  const autoRef = useRef(false);
  const won = tries.length && tries[tries.length - 1].hits === len;
  const lost = !won && tries.length >= maxTries;

  useEffect(() => {
    if ((won || lost) && !autoRef.current && s.minRemaining <= 0) {
      autoRef.current = true;
      s.submit({});
    }
  }, [won, lost, s.minRemaining]); // eslint-disable-line

  const probe = async () => { if (code.length === len && !s.busy) { const d = await s.act('probe', { code }); if (d == null) return; setCode([]); } };
  const PALETTE = ['#7c5cff', '#22d3ee', '#a3e635', '#fb923c', '#f472b6', '#fbbf24', '#fb7185', '#34d399'];

  return (
    <div>
      <p className="lg-sub" style={{ marginBottom: 12 }}>کد {faNum(len)}خانه‌ای را حدس بزن؛ بعد از هر تلاش تعداد خانه‌های درست را می‌بینی.</p>
      <div className="lg-logic-code">
        {Array.from({ length: len }, (_, i) => (
          <button
            key={i} className="lg-logic-slot"
            style={{ background: code[i] != null ? PALETTE[code[i] % PALETTE.length] : undefined }}
            onClick={() => setCode((c) => { const t = [...c]; t.splice(i, 1); return t; })}
            aria-label={`خانه ${i + 1}`}
          >{code[i] == null ? '+' : ''}</button>
        ))}
        <span className="lg-logic-tries">تلاش {faNum(tries.length + (won || lost ? 0 : 1))} از {faNum(maxTries)}</span>
      </div>
      <div className="lg-logic-palette">
        {Array.from({ length: colors }, (_, c) => (
          <button key={c} className="lg-logic-dot" style={{ background: PALETTE[c % PALETTE.length] }} disabled={code.length >= len || s.busy || won || lost}
            onClick={() => setCode((x) => (x.length < len ? [...x, c] : x))} aria-label={`رنگ ${c + 1}`} />
        ))}
      </div>
      <button className="lg-btn lg sunny" style={{ width: '100%', marginTop: 14 }} disabled={code.length !== len || s.busy || won || lost} onClick={probe}>
        {s.busy ? 'در حال ثبت…' : 'ثبت تلاش'}
      </button>

      <div className="lg-logic-history">
        {tries.map((t, i) => (
          <div key={i} className="lg-logic-row lg-rise" style={{ '--d': `${Math.min(i, 6) * 0.04}s` }}>
            <span className="lg-logic-idx">{faNum(i + 1)}</span>
            <span className="lg-logic-codes">
              {t.code.map((c, j) => <i key={j} style={{ background: PALETTE[c % PALETTE.length] }} />)}
            </span>
            <span className="lg-logic-hits">
              {Array.from({ length: t.hits }, (_, k) => <i key={k} className="peg on" />)}
              {Array.from({ length: len - t.hits }, (_, k) => <i key={k} className="peg" />)}
            </span>
          </div>
        ))}
      </div>
      {(won || lost) && <p className="lg-sub" style={{ textAlign: 'center', color: won ? 'var(--lg-lime)' : 'var(--lg-red)' }}>
        {won ? '✅ کد درست کشف شد!' : '❌ سقف تلاش تمام شد.'} {s.minRemaining > 0 ? `(${faNum(Math.ceil(s.minRemaining / 1000))}ث تا ثبت معتبر)` : 'در حال ثبت…'}
      </p>}
    </div>
  );
}

/* ============================ MAZE ============================ */
export function MazeGame({ s }) {
  const view = s.session?.view || {};
  const size = view.size || 7;
  const open = view.open || [];
  const start = view.start || [0, 0];
  const end = view.end || [size - 1, size - 1];
  const [path, setPath] = useState([start]);
  useEffect(() => { setPath([start]); }, [s.session?.view]); // eslint-disable-line
  const ready = useMinGate(s);
  const atEnd = path.length && path[path.length - 1][0] === end[0] && path[path.length - 1][1] === end[1];

  const click = (r, c) => {
    const last = path[path.length - 1];
    const li = path.findIndex((p) => p[0] === r && p[1] === c);
    if (li >= 0) { setPath(path.slice(0, li + 1)); return; } // backtrack to visited
    const dr = r - last[0], dc = c - last[1];
    if (Math.abs(dr) + Math.abs(dc) !== 1) return;
    const dirIdx = dr === -1 ? 0 : dc === 1 ? 1 : dr === 1 ? 2 : 3; // up,right,down,left
    if (!(open[last[0]]?.[last[1]] & (1 << dirIdx))) return;       // wall blocks
    setPath([...path, [r, c]]);
  };

  const submit = () => s.submit({ path });
  return (
    <div>
      <div className="lg-mem-meta">
        <span>طول مسیر: {faNum(path.length)}</span>
        <span>{atEnd ? '🏁 به پایان رسیدی' : 'از S شروع کن و به E برس'}</span>
      </div>
      <div className="lg-maze" style={{ '--n': size }}>
        {Array.from({ length: size * size }, (_, k) => {
          const r = Math.floor(k / size), c = k % size;
          const o = open[r]?.[c] || 0;
          const onPath = path.findIndex((p) => p[0] === r && p[1] === c);
          const isStart = r === start[0] && c === start[1];
          const isEnd = r === end[0] && c === end[1];
          return (
            <button key={k} className={`lg-maze-cell${onPath >= 0 ? ' on' : ''}${isStart ? ' s' : ''}${isEnd ? ' e' : ''}`}
              style={{
                borderTopWidth: o & 1 ? 3 : 1, borderRightWidth: o & 2 ? 3 : 1,
                borderBottomWidth: o & 4 ? 3 : 1, borderLeftWidth: o & 8 ? 3 : 1,
              }}
              onClick={() => click(r, c)} aria-label={`خانه ${r + 1},${c + 1}`}>
              {isStart ? 'S' : isEnd ? 'E' : onPath >= 0 ? faNum(onPath + 1) : ''}
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
        <button className="lg-btn ghost" onClick={() => setPath([start])} disabled={path.length <= 1}>بازگشت به شروع</button>
        <button className="lg-btn sunny" style={{ flex: 1 }} disabled={s.busy || !ready || !atEnd} onClick={submit}>
          {!atEnd ? 'به پایان برس' : ready ? 'ثبت مسیر' : `صبر… ${faNum(Math.ceil(s.minRemaining / 1000))}ث`}
        </button>
      </div>
    </div>
  );
}

/* ============================ PATTERN ============================ */
export function PatternGame({ s }) {
  const questions = s.session?.view?.questions || [];
  const [ans, setAns] = useState(() => questions.map(() => null));
  useEffect(() => { setAns(questions.map(() => null)); }, [s.session?.view]); // eslint-disable-line
  const ready = useMinGate(s);
  const answered = ans.filter((a) => a != null).length;
  const submit = () => s.submit({ answers: ans.map((a) => (a == null ? -1 : a)) });
  const SYM = ['▲', '●', '■', '◆', '★', '▼'];

  return (
    <div>
      <p className="lg-sub" style={{ marginBottom: 14 }}>الگوی هر سؤال را پیدا کن: در «ادامهٔ دنباله» گزینهٔ درست را بزن؛ در «ردیابی» خانهٔ متفاوت را پیدا کن.</p>
      <div style={{ display: 'grid', gap: 14 }}>
        {questions.map((q, i) => (
          <div key={i} className="lg-panel lg-rise" style={{ '--d': `${i * 0.06}s`, opacity: ans[i] != null ? 0.85 : 1 }}>
            <div className="lg-mem-meta" style={{ marginBottom: 10 }}>
              <span>سؤال {faNum(i + 1)} از {faNum(questions.length)}</span>
              {ans[i] != null && <span style={{ color: 'var(--lg-lime)' }}>انتخاب شد ✓</span>}
            </div>
            {q.type === 'seq' ? (
              <>
                <div className="lg-seq">
                  {q.seq.map((v, k) => <span key={k}>{faNum(v)}</span>)}
                  <span className="lg-seq-q">؟</span>
                </div>
                <div className="lg-seq-opts">
                  {q.options.map((o, k) => (
                    <button key={k} className={`lg-seq-btn${ans[i] === k ? ' on' : ''}`} onClick={() => setAns((a) => a.map((v, j) => (j === i ? k : v)))}>
                      {faNum(o)}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="lg-diff-rows">
                  <div className="lg-diff-row">{q.row1.map((ch, k) => <span key={k}>{ch}</span>)}</div>
                  <div className="lg-diff-row">{q.row2.map((ch, k) => (
                    <button key={k} className={ans[i] === k ? 'on' : ''} onClick={() => setAns((a) => a.map((v, j) => (j === i ? k : v)))} aria-label={`خانه ${k + 1}`}>{ch}</button>
                  ))}</div>
                </div>
                <p className="lg-sub" style={{ marginTop: 8 }}>خانهٔ متفاوت ردیف دوم را بزن.</p>
              </>
            )}
          </div>
        ))}
      </div>
      <button className="lg-btn lg sunny" style={{ width: '100%', marginTop: 16 }} disabled={s.busy || answered < questions.length || !ready} onClick={submit}>
        {s.busy ? 'در حال ثبت…' : answered < questions.length ? `هنوز ${faNum(questions.length - answered)} سؤال مانده` : !ready ? `صبر کن… ${faNum(Math.ceil(s.minRemaining / 1000))}ث` : 'ثبت پاسخ‌ها'}
      </button>
    </div>
  );
}

export const Games = {
  math: MathGame, memory: MemoryGame, reaction: ReactionGame, puzzle: PuzzleGame,
  word: WordGame, logic: LogicGame, maze: MazeGame, pattern: PatternGame,
};
