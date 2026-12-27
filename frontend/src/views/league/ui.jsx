'use client';
/* Shared league UI atoms (NGL-03). */
import { useEffect, useState } from 'react';
import { GAME_ICONS, GAME_GRADIENTS, GAME_LABELS } from './icons.jsx';
import { faNum } from '../../utils/fa.js';

export function GameIcon({ id, size = 52 }) {
  const Ico = GAME_ICONS[id] || GAME_ICONS.memory;
  const [g1, g2] = GAME_GRADIENTS[id] || GAME_GRADIENTS.memory;
  return (
    <span className="lg-gicon" style={{ width: size, height: size, background: `linear-gradient(135deg, ${g1}, ${g2})` }}>
      <Ico style={{ width: size * 0.5, height: size * 0.5 }} />
    </span>
  );
}
export const gameLabel = (id) => GAME_LABELS[id] || id;
export const gameGradient = (id) => {
  const [g1, g2] = GAME_GRADIENTS[id] || GAME_GRADIENTS.memory;
  return { '--g1': g1, '--g2': g2 };
};

export function DiffDots({ level = 1 }) {
  return (
    <span className="lg-diff" title={`دشواری ${faNum(level)} از ۳`}>
      {[1, 2, 3].map((i) => <i key={i} className={i <= level ? 'on' : ''} />)}
    </span>
  );
}

const TIER_IDS = ['novice', 'explorer', 'challenger', 'master', 'champion', 'legend'];
export function TierPill({ tier, tiers }) {
  if (!tier) return null;
  let idx = tiers ? tiers.findIndex((t) => t.id === tier.id) : TIER_IDS.indexOf(tier.id);
  if (idx < 0) idx = 0;
  return <span className={`lg-tier-pill lg-tier-${Math.min(idx, 5)}`}>{tier.name}</span>;
}

export function PeriodBadge({ period }) {
  const cls = period === 'daily' ? 'rooz' : period === 'weekly' ? 'hafte' : 'dige';
  const txt = period === 'daily' ? 'روزانه' : period === 'weekly' ? 'هفتگی' : 'رویدادی';
  return <span className={`lg-period ${cls}`}>{txt}</span>;
}

/* remainingMs → «۲ روز» / «۵ ساعت» / «۳۰ دقیقه» */
export function formatRemaining(ms) {
  if (!ms || ms <= 0) return 'تمام شد';
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${faNum(Math.max(1, m))} دقیقه`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${faNum(h)} ساعت`;
  return `${faNum(Math.floor(h / 24))} روز`;
}

/* history row helpers (API: game_id/gameName/accuracy/duration_ms/created_at) */
export function histSeconds(h) { return Math.max(1, Math.round((h.duration_ms || 0) / 1000)); }
export function histAccPct(h) { return Math.round((h.accuracy || 0) * 100); }

export function ProgressBar({ value = 0, max = 1, tone = '' }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className={`lg-progress ${tone}`} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

function pad(n) { return String(n).padStart(2, '0'); }

export function Countdown({ until, compact = false }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const ms = Math.max(0, (until || 0) - now);
  const d = Math.floor(ms / 86400000);
  const h = Math.floor(ms / 3600000) % 24;
  const m = Math.floor(ms / 60000) % 60;
  const s = Math.floor(ms / 1000) % 60;
  if (compact) return <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 800 }}>{d > 0 ? `${faNum(d)} روز` : `${faNum(h)}:${faNum(pad(m))}:${faNum(pad(s))}`}</span>;
  return (
    <span className="lg-countdown" aria-label="زمان باقی‌مانده">
      <span>{faNum(d)}<small>روز</small></span>
      <span>{faNum(pad(h))}<small>ساعت</small></span>
      <span>{faNum(pad(m))}<small>دقیقه</small></span>
      <span>{faNum(pad(s))}<small>ثانیه</small></span>
    </span>
  );
}

export function Skeleton({ h = 90, w = '100%', r = 14, d = 0 }) {
  return <div className="lg-skel" style={{ height: h, width: w, borderRadius: r, animationDelay: `${d}s` }} />;
}

export function EmptyState({ icon, title, hint }) {
  return (
    <div className="lg-empty">
      <span className="lg-empty-ico" aria-hidden style={icon ? undefined : { opacity: 0.55 }}>{icon || '★'}</span>
      <div style={{ fontWeight: 800, color: 'var(--lg-text)' }}>{title}</div>
      {hint && <div style={{ fontSize: 12.5, marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

export function ErrorBox({ error, retry }) {
  return (
    <div className="lg-error" role="alert">
      {error}
      {retry && <button className="lg-btn ghost sm" style={{ marginRight: 10 }} onClick={retry}>تلاش دوباره</button>}
    </div>
  );
}

/* Confetti burst — mounted briefly after a claim/reward. */
export function Confetti({ fire }) {
  const [pieces, setPieces] = useState([]);
  useEffect(() => {
    if (!fire) return;
    const colors = ['#7c5cff', '#22d3ee', '#a3e635', '#fb923c', '#f472b6', '#fbbf24'];
    setPieces(Array.from({ length: 64 }, (_, i) => ({
      id: `${fire}-${i}`,
      left: Math.random() * 100,
      delay: Math.random() * 0.5,
      dur: 1.6 + Math.random() * 1.4,
      color: colors[i % colors.length],
      rot: Math.random() * 360,
    })));
    const t = setTimeout(() => setPieces([]), 3400);
    return () => clearTimeout(t);
  }, [fire]);
  if (!pieces.length) return null;
  return (
    <div className="lg-confetti" aria-hidden>
      {pieces.map((p) => (
        <i key={p.id} style={{ left: `${p.left}%`, background: p.color, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, transform: `rotate(${p.rot}deg)` }} />
      ))}
    </div>
  );
}

export function formatTimeAgo(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'همین حالا';
  if (mins < 60) return `${faNum(mins)} دقیقه پیش`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${faNum(hrs)} ساعت پیش`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${faNum(days)} روز پیش`;
  return faNum(new Date(iso).toLocaleDateString('fa-IR'));
}
