'use client';
/* League lobby home (NGL-03): hero, hot games, mission pulse, recent plays. */
import { Link, useNavigate } from '../../routing/navigation';
import { faNum } from '../../utils/fa.js';
import { useLeague, useHistory } from './useLeague.js';
import {
  GameIcon, TierPill, ProgressBar, PeriodBadge, Countdown, Skeleton, ErrorBox, EmptyState,
  gameLabel, gameGradient, formatTimeAgo,
} from './ui.jsx';
import { IconSpark, IconTrophy, IconTarget, IconBolt, IconFlag, IconClock, IconGamepad, IconCheck } from './icons.jsx';

export default function LobbyHome() {
  const navigate = useNavigate();
  const { games, season, my, challenges, loading, error, reload } = useLeague();
  const { history } = useHistory();
  const coins = my?.coins;
  const endsAt = season?.endsInMs ? Date.now() + season.endsInMs : null;
  const totals = history ? { games: history.length, wins: history.filter((h) => h.outcome === 'won').length } : null;

  if (error) return <ErrorBox error={error} retry={reload} />;

  const featured = (games || []).filter((g) => g.enabled).slice(0, 4);
  const daily = (challenges || []).filter((c) => c.kind === 'daily').slice(0, 3);
  const top = season?.top || [];
  const rank = season?.rank;
  const score = season?.myScore ?? 0;

  return (
    <div>
      {/* ============ HERO ============ */}
      <section className="lg-hero lg-rise" style={{ '--d': '0s' }}>
        <span className="lg-hero-kicker"><IconBolt style={{ width: 14, height: 14 }} /> فصل {season?.name || '…'} · رقابت دانش‌آموزان نیمکت</span>
        <h1>
          وارد <span className="lg-grad-text">جهان بازی</span> شو؛<br />
          امتیاز بگیر، صعود کن، بدرخش.
        </h1>
        <p className="lg-sub" style={{ maxWidth: 520 }}>
          هر بازی واقعی است، هر امتیازی از مهارت تو می‌آید و هر رتبه‌ای در لیگ فصل ثبت می‌شود — بدون امتیاز ساختگی، بدون میان‌بر.
        </p>

        <div className="lg-hero-stats">
          <div className="lg-stat">
            <div className="lg-stat-label">امتیاز من در فصل</div>
            <div className="lg-stat-value v-cyan">{loading ? '…' : faNum(score)}</div>
          </div>
          <div className="lg-stat">
            <div className="lg-stat-label">رتبهٔ من</div>
            <div className="lg-stat-value v-lime">{rank ? `#${faNum(rank)}` : '—'}</div>
          </div>
          <div className="lg-stat">
            <div className="lg-stat-label">سطح من</div>
            <div className="lg-stat-value v-gold" style={{ fontSize: 17 }}>
              {loading ? '…' : season?.tier ? season.tier.name : 'تازه‌کار'}
            </div>
          </div>
          <div className="lg-stat">
            <div className="lg-stat-label">سکه‌های من</div>
            <div className="lg-stat-value" style={{ color: 'var(--lg-gold)' }}>{coins == null ? '…' : faNum(coins)}</div>
          </div>
        </div>

        <div className="lg-hero-cta">
          <button className="lg-btn lg" onClick={() => navigate('/league/games')}>
            <IconBolt style={{ width: 18, height: 18 }} /> همین حالا بازی کن
          </button>
          <Link to="/league/leaderboard" className="lg-btn ghost lg">
            <IconTrophy style={{ width: 17, height: 17 }} /> جدول لیگ
          </Link>
          {endsAt ? (
            <span className="lg-chip" style={{ alignSelf: 'center' }}>
              <IconClock style={{ width: 13, height: 13, verticalAlign: -2 }} /> پایان فصل: <Countdown until={endsAt} compact />
            </span>
          ) : null}
        </div>
      </section>

      {/* ============ MISSION PULSE ============ */}
      <section className="lg-section">
        <div className="lg-section-head">
          <h2 className="lg-h2"><IconTarget style={{ width: 17, height: 17, verticalAlign: -3, color: 'var(--lg-pink)' }} /> مأموریت‌های امروز</h2>
          <Link to="/league/missions">همهٔ مأموریت‌ها ←</Link>
        </div>
        {loading ? (
          <div className="lg-grid"><Skeleton h={74} /><Skeleton h={74} d={0.1} /><Skeleton h={74} d={0.2} /></div>
        ) : daily.length === 0 ? (
          <div className="lg-panel"><EmptyState icon={<IconTarget style={{ width: 40, height: 40 }} />} title="مأموریت روزانه‌ای فعال نیست" hint="به‌زودی مأموریت تازه می‌آید." /></div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {daily.map((c, i) => (
              <div key={c.id} className={`lg-mission${c.done ? ' done' : ''}`} style={{ '--d': `${i * 0.06}s` }}>
                <span className="lg-mission-ico">{c.done ? <IconCheck style={{ width: 20, height: 20 }} /> : <IconTarget style={{ width: 20, height: 20 }} />}</span>
                <div className="lg-mission-body">
                  <div className="lg-mission-title">
                    {c.title} <PeriodBadge period={c.kind} />
                  </div>
                  <div className="lg-mission-meta">
                    <span>{faNum(c.progress)} از {faNum(c.target)}</span>
                    <span className="lg-reward pts">+{faNum(c.points)} امتیاز</span>
                    {c.coins > 0 && <span className="lg-reward coin">+{faNum(c.coins)} سکه</span>}
                  </div>
                  <div style={{ marginTop: 7 }}><ProgressBar value={c.progress} max={c.target} tone={c.done ? 'lime' : ''} /></div>
                </div>
                {c.done && <Link to="/league/missions" className="lg-btn lime sm">دریافت</Link>}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ============ HOT GAMES ============ */}
      <section className="lg-section">
        <div className="lg-section-head">
          <h2 className="lg-h2"><IconSpark style={{ width: 17, height: 17, verticalAlign: -3, color: 'var(--lg-cyan)' }} /> بازی‌های داغ</h2>
          <Link to="/league/games">همهٔ {faNum(games?.length || 10)} بازی ←</Link>
        </div>
        {loading ? (
          <div className="lg-grid"><Skeleton h={168} /><Skeleton h={168} d={0.1} /><Skeleton h={168} d={0.2} /></div>
        ) : (
          <div className="lg-grid">
            {featured.map((g, i) => {
              const best = g.best || 0;
              return (
                <Link key={g.id} to={`/league/games/${g.id}`} className="lg-gcard" style={{ ...gameGradient(g.id), '--d': `${i * 0.07}s` }}>
                  <div className="lg-gcard-top">
                    <GameIcon id={g.id} />
                    <span className="lg-gcard-points"><IconBolt style={{ width: 11, height: 11, verticalAlign: -1.5 }} /> {faNum(g.basePoints)} امتیاز پایه</span>
                  </div>
                  <h3>{g.name}</h3>
                  <p>{g.tagline}</p>
                  <div className="lg-gcard-foot">
                    <span className="lg-tag">{gameLabel(g.id)}</span>
                    {best > 0 ? <span className="lg-best">بهترین: {faNum(best)}</span> : <span className="lg-best" style={{ color: 'var(--lg-muted)' }}>بازی نکرده‌ای</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ============ STANDINGS + ACTIVITY ============ */}
      <section className="lg-section" style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <div className="lg-panel" style={{ '--d': '0.1s' }}>
          <div className="lg-section-head" style={{ marginBottom: 8 }}>
            <h2 className="lg-h2" style={{ fontSize: 16 }}><IconTrophy style={{ width: 16, height: 16, verticalAlign: -3, color: 'var(--lg-gold)' }} /> صدرنشینان فصل</h2>
            <Link to="/league/leaderboard">کامل ←</Link>
          </div>
          {loading ? <Skeleton h={120} /> : top.length === 0 ? (
            <EmptyState icon={<IconTrophy style={{ width: 40, height: 40 }} />} title="هنوز امتیازی ثبت نشده" hint="نفر اول لیگ می‌توانی تو باشی." />
          ) : top.slice(0, 5).map((row, i) => (
            <div key={i} className={`lg-lb-row${row.isMe ? ' me' : ''}`} style={{ gridTemplateColumns: '40px 1fr auto auto', '--d': `${i * 0.05}s` }}>
              <span className="lg-lb-rank">{faNum(row.rank || i + 1)}</span>
              <span className="lg-lb-alias">{row.alias}{row.isMe ? ' (تو)' : ''}</span>
              <TierPill tier={row.tier} tiers={season?.tiers} />
              <span className="lg-lb-score">{faNum(row.points)}</span>
            </div>
          ))}
        </div>

        <div className="lg-panel" style={{ '--d': '0.16s' }}>
          <div className="lg-section-head" style={{ marginBottom: 8 }}>
            <h2 className="lg-h2" style={{ fontSize: 16 }}><IconFlag style={{ width: 16, height: 16, verticalAlign: -3, color: 'var(--lg-lime)' }} /> آخرین بازی‌های من</h2>
            <Link to="/league/profile">تاریخچه ←</Link>
          </div>
          {loading ? <Skeleton h={120} /> : !history || history.length === 0 ? (
            <EmptyState icon={<IconGamepad style={{ width: 40, height: 40 }} />} title="هنوز بازی نکرده‌ای" hint="اولین بازی‌ات را از سالن بازی شروع کن." />
          ) : history.slice(0, 5).map((h, i) => (
            <div key={i} className="lg-hrow" style={{ '--d': `${i * 0.05}s` }}>
              <GameIcon id={h.game_id} size={32} />
              <span style={{ fontWeight: 700 }}>{h.gameName}</span>
              <span className={`lg-outcome ${h.outcome === 'won' ? 'won' : h.outcome === 'lost' ? 'lost' : 'part'}`}>
                {h.outcome === 'won' ? 'برد' : h.outcome === 'lost' ? 'باخت' : 'شرکت'}
              </span>
              <span style={{ fontWeight: 900, color: 'var(--lg-cyan)', fontVariantNumeric: 'tabular-nums' }}>{faNum(h.score)}</span>
            </div>
          ))}
          {totals && (
            <div className="lg-mission-meta" style={{ justifyContent: 'space-between', marginTop: 6 }}>
              <span>کل بازی: {faNum(totals.games)}</span>
              <span>برد: {faNum(totals.wins)}</span>
              <span>درصد برد: {faNum(totals.games ? Math.round((totals.wins / totals.games) * 100) : 0)}٪</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
