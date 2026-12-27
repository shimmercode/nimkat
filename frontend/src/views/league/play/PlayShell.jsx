'use client';
/* Play shell (NGL-04): HUD, timer, min-duration gate, exit, result screen. */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '../../../routing/navigation';
import { api } from '../../../api.js';
import { toast } from '../../../utils/toast.js';
import { faNum } from '../../../utils/fa.js';
import { useSession } from './useSession.js';
import { GAME_ICONS, GAME_GRADIENTS } from '../icons.jsx';
import { Skeleton, ErrorBox, Confetti, gameLabel } from '../ui.jsx';
import { Games } from './games.jsx';
import AdventureGame from './AdventureGame.jsx';
import { IconArrowBack, IconBolt, IconTrophy, IconGamepad } from '../icons.jsx';

function fmt(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(t / 60), s = t % 60;
  return `${faNum(m)}:${faNum(String(s).padStart(2, '0'))}`;
}

export default function PlayShell({ sessionId }) {
  const navigate = useNavigate();
  const s = useSession(sessionId);
  const [confirmExit, setConfirmExit] = useState(false);
  const metaRef = useRef(null);
  if (s.session) metaRef.current = { gameId: s.session.gameId, difficulty: s.session.difficulty, mode: s.session.mode };

  if (s.loading) return <div style={{ display: 'grid', gap: 12 }}><Skeleton h={70} /><Skeleton h={340} d={0.1} /></div>;
  if (s.error) return <ErrorBox error={s.error} retry={() => navigate('/league/games')} />;

  /* ---------- result ---------- */
  if (s.result) return <ResultScreen result={s.result} meta={metaRef.current} navigate={navigate} />;

  const ses = s.session;
  if (!ses) return <ErrorBox error="نشست بازی در دسترس نیست." retry={() => navigate('/league/games')} />;

  const Ico = GAME_ICONS[ses.gameId] || IconGamepad;
  const [g1, g2] = GAME_GRADIENTS[ses.gameId] || ['#7c5cff', '#22d3ee'];
  const lowTime = s.remaining <= 10000;
  const expired = s.remaining <= 0;

  const Game = ses.mode === 'stages' ? AdventureGame : Games[ses.gameId];

  return (
    <div className="lg-play">
      <Confetti fire={s.result ? Date.now() : 0} />
      {/* HUD */}
      <header className="lg-hud lg-rise">
        <button className="lg-btn ghost sm" onClick={() => setConfirmExit(true)}>
          <IconArrowBack style={{ width: 14, height: 14, transform: 'scaleX(-1)' }} /> خروج
        </button>
        <span className="lg-hud-game">
          <span className="lg-hud-ico" style={{ background: `linear-gradient(135deg, ${g1}, ${g2})` }}>
            <Ico style={{ width: 16, height: 16, color: '#fff' }} />
          </span>
          <b>{gameLabel(ses.gameId)}</b>
          <span className="lg-diff" title={ses.difficulty}><i className="on" /></span>
        </span>
        {ses.mode === 'stages' && (
          <span className="lg-chip live">مرحله {faNum((ses.stageIndex ?? 0) + 1)} از {faNum(ses.total ?? 4)} · جان: {faNum(ses.lives ?? 0)}</span>
        )}
        <span className="lg-topbar-spacer" />
        {s.minRemaining > 0 && (
          <span className="lg-chip" style={{ borderColor: 'rgba(251,146,60,.5)', color: 'var(--lg-orange)' }}>
            شروع معتبر: {faNum(Math.ceil(s.minRemaining / 1000))}ث
          </span>
        )}
        <span className={`lg-chip${lowTime ? ' low' : ''}`} style={lowTime ? { color: 'var(--lg-red)', borderColor: 'rgba(251,113,133,.55)' } : undefined}>
          ⏱ {fmt(s.remaining)}
        </span>
      </header>

      {expired && (
        <div className="lg-error" style={{ marginTop: 10 }} role="alert">
          زمان این جلسه تمام شد؛ نتیجه ثبت نشد. به سالن بازی برگرد و دوباره شروع کن.
        </div>
      )}

      {/* game body */}
      <div className="lg-stage lg-rise" style={{ '--d': '0.05s' }}>
        {Game ? <Game s={s} /> : <ErrorBox error={`بازی «${ses.gameId}» هنوز رابط ندارد.`} retry={() => navigate('/league/games')} />}
      </div>

      {/* exit confirm */}
      {confirmExit && (
        <div className="lg-modal" role="dialog" aria-modal="true">
          <div className="lg-modal-card">
            <h3 className="lg-h2">خروج از بازی؟</h3>
            <p className="lg-sub">جلسهٔ فعلی بسته نمی‌شود تا زمانش تمام شود؛ امتیازی ثبت نمی‌شود.</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 14 }}>
              <button className="lg-btn ghost sm" onClick={() => setConfirmExit(false)}>ادامهٔ بازی</button>
              <button className="lg-btn sm sunny" onClick={async () => {
                try { await api(`/games/session/${sessionId}/exit`, { method: 'POST', body: {} }); } catch { /* already closed */ }
                navigate('/league/games');
              }}>خروج</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- result screen ---------------- */
function ResultScreen({ result, meta, navigate }) {
  const won = result.outcome === 'won';
  const [again, setAgain] = useState(false);
  const replay = async () => {
    if (!meta || again) return;
    setAgain(true);
    try {
      const d = await api(`/games/${meta.gameId}/start`, { method: 'POST', body: { difficulty: meta.difficulty } });
      navigate(`/league/play/${d.session.sessionId}`);
    } catch (e) { toast(e.message || 'شروع دوباره ممکن نشد.', 'err'); setAgain(false); }
  };
  return (
    <div className="lg-result lg-rise">
      <Confetti fire={won ? 1 : 0} />
      <div className={`lg-result-badge ${won ? 'won' : 'lost'}`}>
        {won ? <IconTrophy style={{ width: 42, height: 42 }} /> : <IconGamepad style={{ width: 42, height: 42 }} />}
      </div>
      <h1 className="lg-h1" style={{ textAlign: 'center' }}>{won ? 'بردی!' : 'این دور تمام شد'}</h1>
      <p className="lg-sub" style={{ textAlign: 'center' }}>
        {result.replay ? 'این جلسه قبلاً تمام شده بود.' : result.detail || (won ? 'آفرین! نتیجهٔ تو ثبت شد.' : 'این دور را هم تجربه کردی؛ دور بعدی بهتر می‌شود.')}
      </p>

      <div className="lg-hero-stats" style={{ justifyContent: 'center', marginTop: 18 }}>
        <div className="lg-stat" style={{ minWidth: 130 }}>
          <div className="lg-stat-label">امتیاز این دور</div>
          <div className="lg-stat-value v-cyan">{faNum(result.score ?? 0)}</div>
        </div>
        {result.accuracy != null && (
          <div className="lg-stat" style={{ minWidth: 130 }}>
            <div className="lg-stat-label">دقت</div>
            <div className="lg-stat-value v-lime">{faNum(Math.round(result.accuracy * 100))}٪</div>
          </div>
        )}
        {result.reward && (
          <div className="lg-stat" style={{ minWidth: 150 }}>
            <div className="lg-stat-label">پاداش ثبت‌شده</div>
            <div className="lg-stat-value v-gold" style={{ fontSize: 20 }}>
              +{faNum(result.reward.points)} امتیاز{result.reward.coins ? ` · +${faNum(result.reward.coins)} سکه` : ''}
            </div>
            {result.reward.capped && <div className="lg-stat-label" style={{ color: 'var(--lg-orange)' }}>سقف روزانه اعمال شد</div>}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 22 }}>
        {meta && (
          <button className="lg-btn lg sunny" onClick={replay} disabled={again}>
            <IconBolt style={{ width: 17, height: 17 }} /> {again ? 'در حال شروع…' : 'یک دور دیگر'}
          </button>
        )}
        <button className="lg-btn lg ghost" onClick={() => navigate('/league/games')}>
          <IconGamepad style={{ width: 16, height: 16 }} /> سالن بازی
        </button>
        <button className="lg-btn lg ghost" onClick={() => navigate('/league/profile')}>
          تاریخچهٔ من
        </button>
      </div>
      <p className="lg-sub" style={{ textAlign: 'center', marginTop: 14 }}>
        پاداش در حساب نیمکلاپ ثبت شد؛ در لابی امتیاز فصل و رتبهٔات به‌روز می‌شود.
      </p>
    </div>
  );
}
