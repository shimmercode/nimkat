'use client';
/* Missions & challenges (NGL-03): live progress + idempotent claim + confetti. */
import { useState } from 'react';
import { api } from '../../api.js';
import { toast } from '../../utils/toast.js';
import { faNum } from '../../utils/fa.js';
import { useLeague } from './useLeague.js';
import { ProgressBar, PeriodBadge, Skeleton, ErrorBox, EmptyState, Confetti, formatRemaining } from './ui.jsx';
import { IconTarget, IconGiftLg, IconBolt, IconCheck, IconSpark, IconClock, IconTrophy } from './icons.jsx';

const PERIOD_ORDER = { daily: 0, weekly: 1, event: 2, seasonal: 3 };

export default function Missions() {
  const { challenges, loading, error, reload } = useLeague();
  const [claiming, setClaiming] = useState('');
  const [burst, setBurst] = useState(0);

  const claim = async (c) => {
    if (claiming || !c.done || c.claimed) return;
    setClaiming(c.id);
    try {
      const d = await api(`/games/challenges/${c.id}/claim`, { method: 'POST', body: { idempotencyKey: `claim-${c.id}-${c.periodKey}-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}` } });
      toast(`پاداش دریافت شد: ${faNum(d.claim.points)} امتیاز${d.claim.coins ? ` + ${faNum(d.claim.coins)} سکه` : ''} `, 'ok');
      setBurst(Date.now());
      await reload();
    } catch (e) {
      toast(e.message || 'دریافت پاداش ممکن نشد.', 'err');
    } finally {
      setClaiming('');
    }
  };

  if (error) return <ErrorBox error={error} retry={reload} />;

  const sorted = [...(challenges || [])].sort((a, b) => (PERIOD_ORDER[a.kind] ?? 9) - (PERIOD_ORDER[b.kind] ?? 9));
  const doneCount = sorted.filter((c) => c.claimed || c.done).length;

  return (
    <div>
      <Confetti fire={burst} />
      <header className="lg-rise">
        <h1 className="lg-h1"><IconTarget style={{ width: 24, height: 24, verticalAlign: -5, color: 'var(--lg-pink)' }} /> مأموریت‌ها و چالش‌ها</h1>
        <p className="lg-sub">شرط هر مأموریت را ببین، بازی کن، پیشرفت را زنده ببین و پاداش را یک بار دریافت کن.</p>
      </header>

      <div className="lg-tiles" style={{ marginTop: 16 }}>
        <div className="lg-tile" style={{ '--d': '0.05s' }}>
          <div className="lg-stat-label">مأموریت‌های فعال</div>
          <b>{loading ? '…' : faNum(sorted.length)}</b>
        </div>
        <div className="lg-tile" style={{ '--d': '0.1s' }}>
          <div className="lg-stat-label">تکمیل‌شده</div>
          <b style={{ color: 'var(--lg-lime)' }}>{loading ? '…' : faNum(doneCount)}</b>
        </div>
        <div className="lg-tile" style={{ '--d': '0.15s' }}>
          <div className="lg-stat-label">در انتظار دریافت</div>
          <b style={{ color: 'var(--lg-gold)' }}>{loading ? '…' : faNum(sorted.filter((c) => c.done && !c.claimed).length)}</b>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'grid', gap: 10, marginTop: 16 }}>
          {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} h={86} d={i * 0.06} />)}
        </div>
      ) : sorted.length === 0 ? (
        <div className="lg-panel" style={{ marginTop: 16 }}>
          <EmptyState icon={<IconTarget style={{ width: 40, height: 40 }} />} title="فعلاً مأموریتی باز نیست" hint="به‌زودی چالش‌های تازه فصل شروع می‌شود." />
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 10, marginTop: 16 }}>
          {sorted.map((c, i) => {
            const claimable = c.done && !c.claimed;
            return (
              <div key={c.id} className={`lg-mission${c.claimed ? ' claimed' : c.done ? ' done' : ''}`} style={{ '--d': `${Math.min(i, 8) * 0.05}s` }}>
                <span className="lg-mission-ico">
                  {c.claimed ? <IconGiftLg style={{ width: 20, height: 20 }} />
                    : c.done ? <IconCheck style={{ width: 20, height: 20 }} />
                    : c.kind === 'daily' ? <IconSpark style={{ width: 20, height: 20 }} />
                    : c.kind === 'weekly' ? <IconClock style={{ width: 20, height: 20 }} />
                    : <IconTrophy style={{ width: 20, height: 20 }} />}
                </span>
                <div className="lg-mission-body">
                  <div className="lg-mission-title">
                    {c.title}
                    <PeriodBadge period={c.kind} />
                    {c.claimed && <span className="lg-reward" style={{ color: 'var(--lg-muted)', border: '1px solid var(--lg-border)' }}>دریافت شد</span>}
                  </div>
                  <div className="lg-mission-meta">
                    <span><IconBolt style={{ width: 11, height: 11, verticalAlign: -1.5 }} /> {faNum(c.progress)} / {faNum(c.target)}</span>
                    <span className="lg-reward pts">+{faNum(c.points)} امتیاز</span>
                    {c.coins > 0 && <span className="lg-reward coin"><IconGiftLg style={{ width: 11, height: 11 }} /> {faNum(c.coins)} سکه</span>}
                    {c.remainingMs != null && <span style={{ opacity: 0.75 }}>اعتبار: {formatRemaining(c.remainingMs)}</span>}
                  </div>
                  <div style={{ marginTop: 7 }}><ProgressBar value={c.progress} max={c.target} tone={c.claimed || c.done ? 'lime' : ''} /></div>
                </div>
                <button
                  className={`lg-btn sm ${claimable ? 'lime' : 'ghost'}`}
                  disabled={!claimable || claiming === c.id}
                  onClick={() => claim(c)}
                >
                  {claiming === c.id ? '…' : c.claimed ? '✓' : claimable ? 'دریافت پاداش' : `${faNum(Math.max(0, c.target - c.progress))} مانده`}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <p className="lg-sub" style={{ marginTop: 14 }}>
        پیشرفت مأموریت‌ها از روی بازی‌های واقعی شما حساب می‌شود؛ دریافت پاداش idempotent است و دو بار نمی‌گیرد.
      </p>
    </div>
  );
}
