'use client';
/* Season leaderboard (NGL-03): podium, tiers, full standings with my row. */
import { useLeague } from './useLeague.js';
import { faNum } from '../../utils/fa.js';
import { TierPill, Countdown, Skeleton, ErrorBox, EmptyState } from './ui.jsx';
import { IconTrophy, IconMedal, IconClock, IconFlag } from './icons.jsx';

export default function Leaderboard() {
  const { season, loading, error, reload } = useLeague();

  if (error) return <ErrorBox error={error} retry={reload} />;
  if (loading) return <div style={{ display: 'grid', gap: 12 }}><Skeleton h={120} /><Skeleton h={280} d={0.1} /></div>;

  const top = season?.top || [];
  const podium = top.slice(0, 3);
  const rest = top.slice(3);
  const order = [podium[1], podium[0], podium[2]]; // 2nd, 1st, 3rd visually
  const endsAt = season?.endsInMs ? Date.now() + season.endsInMs : null;

  return (
    <div>
      <header className="lg-rise">
        <h1 className="lg-h1"><IconTrophy style={{ width: 24, height: 24, verticalAlign: -5, color: 'var(--lg-gold)' }} /> رتبه‌بندی فصل</h1>
        <p className="lg-sub">
          فصل {season?.name || '—'} · امتیازها از بازی‌های واقعی ثبت می‌شود · برای حریم خصوصی همه با نام مستعار دیده می‌شوند.
        </p>
      </header>

      <section className="lg-panel lg-rise" style={{ '--d': '0.06s', marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div className="lg-stat-label"><IconClock style={{ width: 12, height: 12, verticalAlign: -2 }} /> زمان باقی‌مانده تا پایان فصل</div>
          <div style={{ marginTop: 6 }}>{endsAt ? <Countdown until={endsAt} /> : '—'}</div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div className="lg-stat" style={{ minWidth: 120 }}>
            <div className="lg-stat-label">امتیاز من</div>
            <div className="lg-stat-value v-cyan" style={{ fontSize: 22 }}>{faNum(season?.myScore ?? 0)}</div>
          </div>
          <div className="lg-stat" style={{ minWidth: 120 }}>
            <div className="lg-stat-label">رتبهٔ من</div>
            <div className="lg-stat-value v-lime" style={{ fontSize: 22 }}>{season?.rank ? `#${faNum(season.rank)}` : '—'}</div>
          </div>
          {season?.tier && (
            <div className="lg-stat" style={{ minWidth: 130 }}>
              <div className="lg-stat-label">سطح</div>
              <div style={{ marginTop: 6 }}><TierPill tier={season.tier} tiers={season.tiers} /></div>
            </div>
          )}
        </div>
      </section>

      <section className="lg-section">
        <div className="lg-section-head"><h2 className="lg-h2"><IconMedal style={{ width: 17, height: 17, verticalAlign: -3, color: 'var(--lg-gold)' }} /> سکوی برترها</h2></div>
        {podium.length === 0 ? (
          <div className="lg-panel"><EmptyState icon={<IconTrophy style={{ width: 40, height: 40 }} />} title="هنوز امتیازی در فصل ثبت نشده" hint="نفر اول این فصل می‌توانی تو باشی." /></div>
        ) : (
          <div className="lg-podium">
            {order.map((row, idx) => {
              if (!row) return <span key={`e${idx}`} />;
              const place = row === podium[0] ? 1 : row === podium[1] ? 2 : 3;
              const cls = place === 1 ? 'first' : place === 2 ? 'second' : 'third';
              return (
                <div key={place} className={`lg-pod ${cls} lg-rise`} style={{ '--d': `${idx * 0.1}s` }}>
                  <div className="lg-pod-medal">{place === 1 ? <IconMedal style={{ width: 24, height: 24 }} /> : faNum(place)}</div>
                  <div className="lg-pod-alias">{row.alias}{row.isMe ? ' (تو)' : ''}</div>
                  <div className="lg-pod-score">{faNum(row.points)}</div>
                  <div style={{ marginTop: 6 }}><TierPill tier={row.tier} tiers={season?.tiers} /></div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="lg-section">
        <div className="lg-section-head"><h2 className="lg-h2"><IconFlag style={{ width: 16, height: 16, verticalAlign: -3, color: 'var(--lg-cyan)' }} /> جدول کامل</h2><span className="lg-sub" style={{ margin: 0 }}>{faNum(season?.total ?? top.length)} بازیکن</span></div>
        {top.length === 0 ? (
          <div className="lg-panel"><EmptyState icon={<IconFlag style={{ width: 40, height: 40 }} />} title="جدول خالی است" /></div>
        ) : (
          <>
            {rest.map((row, i) => (
              <div key={i} className={`lg-lb-row${row.isMe ? ' me' : ''}`} style={{ '--d': `${Math.min(i, 8) * 0.04}s` }}>
                <span className="lg-lb-rank">{faNum(row.rank || i + 4)}</span>
                <span className="lg-lb-alias">{row.alias}{row.isMe ? ' (تو)' : ''}</span>
                <TierPill tier={row.tier} tiers={season?.tiers} />
                <span className="lg-lb-score">{faNum(row.points)}</span>
              </div>
            ))}
            {season?.rank > top.length && season?.myScore != null && (
              <div className="lg-lb-row me">
                <span className="lg-lb-rank">{faNum(season.rank)}</span>
                <span className="lg-lb-alias">تو</span>
                <TierPill tier={season.tier} />
                <span className="lg-lb-score">{faNum(season.myScore)}</span>
              </div>
            )}
          </>
        )}
        <p className="lg-sub" style={{ marginTop: 10 }}>
          جدول از «جوایز ثبت‌شدهٔ بازی‌ها» ساخته می‌شود؛ تغییر دستی یا امتیاز ساختگی ممکن نیست.
        </p>
      </section>
    </div>
  );
}
