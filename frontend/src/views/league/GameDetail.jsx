'use client';
/* Game detail (NGL-03): rules, difficulty pick, stats, start → play route. */
import { useState } from 'react';
import { useParams, useNavigate, Link } from '../../routing/navigation';
import { api } from '../../api.js';
import { toast } from '../../utils/toast.js';
import { faNum } from '../../utils/fa.js';
import { useLeague, useHistory } from './useLeague.js';
import { GameIcon, Skeleton, ErrorBox, gameGradient } from './ui.jsx';
import { IconBolt, IconArrowBack, IconTrophy, IconTarget, IconFlag } from './icons.jsx';

export default function GameDetail() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const { games, loading, error, reload, entryFeeEnabled } = useLeague();
  const { history } = useHistory();
  const [difficulty, setDifficulty] = useState('easy');
  const [starting, setStarting] = useState(false);

  const game = (games || []).find((g) => g.id === gameId);
  const plays = (history || []).filter((h) => h.game_id === gameId);
  const best = plays.reduce((m, h) => Math.max(m, h.score || 0), 0);
  const wins = plays.filter((h) => h.outcome === 'won').length;

  if (error) return <ErrorBox error={error} retry={reload} />;
  if (loading) return <div style={{ display: 'grid', gap: 14 }}><Skeleton h={180} /><Skeleton h={240} d={0.1} /></div>;
  if (!game) return <ErrorBox error="این بازی پیدا نشد." retry={() => navigate('/league/games')} />;

  const start = async () => {
    if (starting) return;
    setStarting(true);
    try {
      if (game.mode === 'duel') { navigate('/league/duel'); return; }
      const d = await api(`/games/${game.id}/start`, { method: 'POST', body: { difficulty } });
      navigate(`/league/play/${d.session.sessionId}`);
    } catch (e) {
      toast(e.message || 'شروع بازی ممکن نشد.', 'err');
      setStarting(false);
    }
  };

  return (
    <div>
      <Link to="/league/games" className="lg-btn ghost sm" style={{ marginBottom: 14 }}>
        <IconArrowBack style={{ width: 14, height: 14, transform: 'scaleX(-1)' }} /> سالن بازی
      </Link>

      <header className="lg-hero lg-rise" style={{ ...gameGradient(game.id), display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
        <GameIcon id={game.id} size={76} />
        <div style={{ flex: 1, minWidth: 220 }}>
          <span className="lg-hero-kicker"><IconTarget style={{ width: 13, height: 13 }} /> بازی واقعی · ثبت سمت سرور</span>
          <h1 style={{ fontSize: 'clamp(22px, 4vw, 32px)' }}>{game.name}</h1>
          <p className="lg-sub">{game.tagline}{game.mode === 'duel' ? ' · رقابت زندهٔ دو نفره' : game.mode === 'stages' ? ' · چندمرحله‌ای' : ''}</p>
        </div>
        <div className="lg-hero-stats" style={{ margin: 0, minWidth: 240 }}>
          <div className="lg-stat" style={{ flex: '1 1 100px' }}>
            <div className="lg-stat-label">امتیاز پایه</div>
            <div className="lg-stat-value v-gold" style={{ fontSize: 20 }}>{faNum(game.basePoints)}</div>
          </div>
          <div className="lg-stat" style={{ flex: '1 1 100px' }}>
            <div className="lg-stat-label">بهترین من</div>
            <div className="lg-stat-value v-cyan" style={{ fontSize: 20 }}>{best ? faNum(best) : '—'}</div>
          </div>
          <div className="lg-stat" style={{ flex: '1 1 100px' }}>
            <div className="lg-stat-label">برد/بازی</div>
            <div className="lg-stat-value v-lime" style={{ fontSize: 20 }}>{faNum(wins)}/{faNum(plays.length)}</div>
          </div>
        </div>
      </header>

      <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', marginTop: 16 }}>
        <section className="lg-panel pad-lg lg-rise" style={{ '--d': '0.08s' }}>
          <h2 className="lg-h2" style={{ marginBottom: 10 }}><IconFlag style={{ width: 17, height: 17, verticalAlign: -3, color: 'var(--lg-cyan)' }} /> قوانین بازی</h2>
          <ol className="lg-rules">
            {(game.rules || []).map((r, i) => <li key={i}>{r}</li>)}
          </ol>
          {entryFeeEnabled && (
            <p className="lg-sub" style={{ marginTop: 12, color: 'var(--lg-orange)' }}>
              ورود به این بازی نیازمند تأیید کارفرما و کسر امتیاز ورودی است.
            </p>
          )}
        </section>

        <section className="lg-panel pad-lg lg-rise" style={{ '--d': '0.14s' }}>
          <h2 className="lg-h2" style={{ marginBottom: 10 }}><IconBolt style={{ width: 17, height: 17, verticalAlign: -3, color: 'var(--lg-orange)' }} /> شروع بازی</h2>
          <p className="lg-sub" style={{ marginBottom: 10 }}>دشواری را انتخاب کن — روی دشواری بالاتر ضریب امتیاز بیشتر است.</p>
          <div className="lg-diffpick">
            {(game.difficulties || [{ id: 'easy', label: 'آسان' }]).map((d) => (
              <button key={d.id} className={difficulty === d.id ? 'on' : ''} onClick={() => setDifficulty(d.id)}>
                {d.label}{d.timeLimitMs ? ` · ${Math.round(d.timeLimitMs / 1000)}ث` : ''}
              </button>
            ))}
          </div>
          <button className="lg-btn lg sunny" style={{ width: '100%', marginTop: 18 }} onClick={start} disabled={starting || !game.enabled}>
            <IconBolt style={{ width: 18, height: 18 }} />
            {starting ? 'در حال شروع…' : 'شروع بازی'}
          </button>
          <p className="lg-sub" style={{ textAlign: 'center', marginTop: 10 }}>
            نتیجه فقط با بازیِ واقعی و تأیید سرور ثبت می‌شود.
          </p>
          {plays.length > 0 && (
            <div style={{ marginTop: 14, borderTop: '1px solid var(--lg-border)', paddingTop: 12 }}>
              <div className="lg-mission-meta" style={{ justifyContent: 'space-between' }}>
                <span><IconTrophy style={{ width: 12, height: 12, verticalAlign: -2, color: 'var(--lg-gold)' }} /> آخرین نتایج</span>
              </div>
              {plays.slice(0, 4).map((h, i) => (
                <div key={i} className="lg-hrow" style={{ gridTemplateColumns: '1fr auto auto', marginTop: 8 }}>
                  <span className={`lg-outcome ${h.outcome === 'won' ? 'won' : h.outcome === 'lost' ? 'lost' : 'part'}`}>
                    {h.outcome === 'won' ? 'برد' : h.outcome === 'lost' ? 'باخت' : 'شرکت'}
                  </span>
                  <span style={{ color: 'var(--lg-muted)', fontSize: 11.5 }}>{faNum(Math.round((h.accuracy || 0) * 100))}٪ درست</span>
                  <span style={{ fontWeight: 900, color: 'var(--lg-cyan)' }}>{faNum(h.score)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
