'use client';
/* Player profile (NGL-03): season stats, coins, full game history. */
import { Link } from '../../routing/navigation';
import { faNum, faPrice } from '../../utils/fa.js';
import { useLeague, useHistory } from './useLeague.js';
import { GameIcon, TierPill, Skeleton, ErrorBox, EmptyState, gameLabel, formatTimeAgo, histSeconds, histAccPct } from './ui.jsx';
import { IconTrophy, IconSpark, IconWalletLg, IconFlag, IconGamepad } from './icons.jsx';
import { api } from '../../api.js';
import { useEffect, useState } from 'react';

export default function PlayerProfile() {
  const { season, my, loading, error, reload } = useLeague();
  const { history, error: hErr, reload: reloadH } = useHistory();
  const coins = my?.coins;
  const totals = history ? { games: history.length, wins: history.filter((h) => h.outcome === 'won').length } : null;
  const [wallet, setWallet] = useState(null);

  useEffect(() => {
    api('/wallet').then((w) => setWallet(w)).catch(() => setWallet(null));
  }, []);

  if (error) return <ErrorBox error={error} retry={reload} />;

  const gamesPlayed = totals?.games ?? 0;
  const wins = totals?.wins ?? 0;
  const winRate = gamesPlayed ? Math.round((wins / gamesPlayed) * 100) : 0;
  const totalScore = (history || []).reduce((s, h) => s + (h.score || 0), 0);

  return (
    <div>
      <header className="lg-hero lg-rise" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="lg-brand-badge" style={{ width: 64, height: 64, borderRadius: 20 }}>
          <IconSpark style={{ width: 30, height: 30, color: '#fff' }} />
        </span>
        <div style={{ flex: 1, minWidth: 200 }}>
          <span className="lg-hero-kicker">پروفایل بازیکن لیگ نیمکت</span>
          <h1 style={{ fontSize: 'clamp(20px, 4vw, 30px)', margin: '4px 0' }}>
            {my?.alias || 'بازیکن نیمکت'}
          </h1>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
            <TierPill tier={season?.tier} tiers={season?.tiers} />
            <span className="lg-chip score"><IconSpark style={{ width: 12, height: 12 }} /> {faNum(season?.myScore ?? 0)} امتیاز فصل</span>
            {season?.rank && <span className="lg-chip live">رتبه #{faNum(season.rank)}</span>}
          </div>
        </div>
        <Link to="/league/leaderboard" className="lg-btn ghost">
          <IconTrophy style={{ width: 16, height: 16 }} /> جدول لیگ
        </Link>
      </header>

      <section className="lg-tiles" style={{ marginTop: 16 }}>
        <div className="lg-tile" style={{ '--d': '0.04s' }}>
          <div className="lg-stat-label">کل بازی‌ها</div><b>{loading ? '…' : faNum(gamesPlayed)}</b>
        </div>
        <div className="lg-tile" style={{ '--d': '0.08s' }}>
          <div className="lg-stat-label">بردها</div><b style={{ color: 'var(--lg-lime)' }}>{loading ? '…' : faNum(wins)}</b>
        </div>
        <div className="lg-tile" style={{ '--d': '0.12s' }}>
          <div className="lg-stat-label">درصد برد</div><b style={{ color: 'var(--lg-cyan)' }}>{loading ? '…' : `${faNum(winRate)}٪`}</b>
        </div>
        <div className="lg-tile" style={{ '--d': '0.16s' }}>
          <div className="lg-stat-label">جمع امتیازها</div><b style={{ color: 'var(--lg-gold)' }}>{loading ? '…' : faNum(totalScore)}</b>
        </div>
        <div className="lg-tile" style={{ '--d': '0.2s' }}>
          <div className="lg-stat-label">سکهٔ نیمکت کلاب</div><b style={{ color: 'var(--lg-gold)' }}>{coins == null ? '…' : faNum(coins)}</b>
        </div>
        <div className="lg-tile" style={{ '--d': '0.24s' }}>
          <div className="lg-stat-label">کیف پول (تومان)</div>
          <b style={{ color: 'var(--lg-lime)', fontSize: 16 }}>{wallet?.balance != null ? `${faPrice(wallet.balance)} تومان` : '—'}</b>
        </div>
      </section>

      <p className="lg-sub" style={{ marginTop: 10 }}>
        <IconWalletLg style={{ width: 13, height: 13, verticalAlign: -2 }} />
        {' '}امتیاز لیگ (رتبهٔ رقابتی) با سکه و کیف پول نیمکلاپ (اعتبار قابل‌مصرف) جداست — هر دو از بازی واقعی می‌آیند و در پنل کلاب قابل مشاهده‌اند.
      </p>

      <section className="lg-section">
        <div className="lg-section-head">
          <h2 className="lg-h2"><IconFlag style={{ width: 17, height: 17, verticalAlign: -3, color: 'var(--lg-lime)' }} /> تاریخچهٔ بازی‌ها</h2>
          <span className="lg-sub" style={{ margin: 0 }}>{faNum(gamesPlayed)} بازی ثبت‌شده</span>
        </div>
        {hErr && <ErrorBox error={hErr} retry={reloadH} />}
        {!history && !hErr ? (
          <div style={{ display: 'grid', gap: 8 }}>{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} h={54} d={i * 0.06} />)}</div>
        ) : history?.length === 0 ? (
          <div className="lg-panel"><EmptyState icon={<IconGamepad style={{ width: 40, height: 40 }} />} title="هنوز بازی‌ای ثبت نشده" hint="از سالن بازی شروع کن — اولین نتیجه‌ات همین‌جا می‌نشیند." /></div>
        ) : (
          <>
            {history.map((h, i) => (
              <div key={i} className="lg-hrow" style={{ '--d': `${Math.min(i, 10) * 0.03}s` }}>
                <GameIcon id={h.game_id} size={34} />
                <span style={{ minWidth: 0 }}>
                  <b style={{ display: 'block', fontSize: 13 }}>{h.gameName}</b>
                  <span style={{ color: 'var(--lg-muted)', fontSize: 11 }}>
                    {formatTimeAgo(h.created_at)} · {faNum(histAccPct(h))}٪ درست · {faNum(histSeconds(h))} ثانیه
                  </span>
                </span>
                <span className={`lg-outcome ${h.outcome === 'won' ? 'won' : h.outcome === 'lost' ? 'lost' : 'part'}`}>
                  {h.outcome === 'won' ? 'برد' : h.outcome === 'lost' ? 'باخت' : 'شرکت'}
                </span>
                <span style={{ fontWeight: 900, color: 'var(--lg-cyan)', fontVariantNumeric: 'tabular-nums' }}>{faNum(h.score)}</span>
              </div>
            ))}
            <div className="lg-mission-meta" style={{ justifyContent: 'space-between', marginTop: 8 }}>
              <span>کل برد: {faNum(wins)}</span>
              <span>کل بازی: {faNum(gamesPlayed)}</span>
              <span>میانگین امتیاز: {faNum(gamesPlayed ? Math.round(totalScore / gamesPlayed) : 0)}</span>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
