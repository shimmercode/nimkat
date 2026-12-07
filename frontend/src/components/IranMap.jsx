'use client';
import { useMemo, useRef, useState } from 'react';
import { faNum } from '../utils/fa.js';
import { makeProjection } from '../utils/geo-projection.js';
import IRAN_GEO from '../data/iran-provinces.json';

/* نقشهٔ جغرافیایی واقعی ایران (سند ۲۰ آبان B-A8 + مأموریت نقشهٔ دقیق):
   - هندسهٔ ۳۱ استان از Natural Earth (Public Domain، blob pins در scripts/build-iran-geo.mjs)
     با ساده‌سازی توپولوژی‌محور (مرز مشترک = arc مشترک → بدون شکاف/هم‌پوشانی) و پروجکشن
     equirectangular با موازی الکمبری φ۰=۳۲٫۵°؛ viewBox ثابت → در تغییر اندازه کشیده/فشرده نمی‌شود.
   - مرز بیرونی ایران از merge توپولوژی با ضخامت بیشتر از مرز استان‌ها تفکیک می‌شود.
   - شمار استادان به‌صورت شناسه‌محور (IR-xx) از API واقعی می‌آید — هیچ عدد ثابتی در این فایل نیست.
   - تعامل: hover (بزرگ‌نمایی tooltip)، کلیک/Enter/Space (انتخاب استان)، Escape (بازگشت)؛
     نشانگرهای شهر = موقعیت عمومی مستند شهر (هرگز موقعیت فردی استاد).
   - دسترس‌پذیری: هر استان نقش دکمه با نام دسترس‌پذیر؛ چیپ‌های استان معادل کیبوردی/موبایلی‌اند؛
     focus visible؛ اطلاعات فقط با رنگ منتقل نمی‌شود (شمار متن است). */

const projection = makeProjection(IRAN_GEO.projection);
const FA_PROVINCE_BY_ID = new Map(IRAN_GEO.provinces.map((p) => [p.id, p.fa]));

function bucketOf(count) {
  if (!count || count <= 0) return 'empty';
  if (count <= 2) return 'low';
  if (count <= 6) return 'mid';
  return 'high';
}

export default function IranMap({
  counts = {},            // { 'IR-07': count } از API واقعی
  selected = '',
  selectedCity = '',
  cities = [],            // شهرهای دارای استاد (از API) — [{city, count, lat, lon, provinceId}]
  onSelectProvince = null,
  onSelectCity = null,
}) {
  const wrapRef = useRef(null);
  const [tip, setTip] = useState(null); // {x,y,title,body}
  const selectable = typeof onSelectProvince === 'function';
  const countOf = (id) => counts[id] || 0;
  const totalProvinces = IRAN_GEO.provinces.length;
  const citiesByProvince = useMemo(() => {
    const m = new Map();
    for (const c of cities) {
      if (!m.has(c.provinceId)) m.set(c.provinceId, []);
      m.get(c.provinceId).push(c);
    }
    return m;
  }, [cities]);

  const showTip = (evt, title, body) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const target = evt?.currentTarget;
    let x, y;
    if (target && target.getBoundingClientRect) {
      const b = target.getBoundingClientRect();
      x = b.left - rect.left + b.width / 2;
      y = b.top - rect.top;
    } else if (evt && evt.clientX != null) {
      x = evt.clientX - rect.left;
      y = evt.clientY - rect.top;
    } else return;
    const w = 190;
    x = Math.max(w / 2 + 4, Math.min(x, rect.width - w / 2 - 4));
    y = Math.max(8, y - 12);
    setTip({ x, y, title, body });
  };
  const hideTip = () => setTip(null);

  const selectProvince = (id) => {
    if (!selectable) return;
    onSelectProvince(selected === id ? '' : id);
  };

  const ariaFor = (id) => {
    const fa = FA_PROVINCE_BY_ID.get(id);
    const n = countOf(id);
    const cityName = citiesByProvince.get(id)?.[0]?.city;
    return `${fa}${n ? `، ${faNum(n)} استاد${cityName ? ` در ${cityName}` : ''}` : '، بدون استاد ثبت‌شده'}`;
  };

  return (
    <div className="nk-iran-map nk-iran-map--geo" ref={wrapRef}>
      <svg
        viewBox={IRAN_GEO.viewBox}
        role="group"
        aria-label={`نقشهٔ جغرافیایی ایران با ${faNum(totalProvinces)} استان — شمار استادان به تفکیک استان`}
        className="nk-iran-map__svg"
        focusable="false"
      >
        {/* مرزهای استان‌ها */}
        {IRAN_GEO.provinces.map((p) => {
          const count = countOf(p.id);
          const isSel = selectable && selected === p.id;
          const bucket = bucketOf(count);
          return (
            <path
              key={p.id}
              d={p.d}
              className={`nk-iran-map__province ${selectable ? 'is-selectable' : ''} ${isSel ? 'is-selected' : ''}`}
              data-bucket={bucket}
              data-province-id={p.id}
              fill={isSel ? 'var(--accent)' : undefined}
              role={selectable ? 'button' : undefined}
              tabIndex={selectable ? 0 : undefined}
              aria-label={selectable ? ariaFor(p.id) : undefined}
              aria-pressed={selectable ? isSel : undefined}
              onMouseMove={selectable ? (e) => showTip(e, p.fa, count ? `${faNum(count)} استاد در نیمکت` : 'هنوز استادی ثبت نشده') : undefined}
              onMouseLeave={hideTip}
              onFocus={selectable ? (e) => showTip(e, p.fa, count ? `${faNum(count)} استاد در نیمکت` : 'هنوز استادی ثبت نشده') : undefined}
              onBlur={hideTip}
              onClick={selectable ? () => selectProvince(p.id) : undefined}
              onKeyDown={selectable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectProvince(p.id); } } : undefined}
            />
          );
        })}
        {/* مرز بیرونی ایران — ضخیم‌تر و قابل تفکیک از مرز استان‌ها */}
        <path d={IRAN_GEO.border} className="nk-iran-map__border" aria-hidden="true" />

        {/* نشانگر تجمیعی شهرهای دارای استاد (موقعیت عمومی مستند شهر) */}
        {cities.map((c) => {
          const [x, y] = projection.project([c.lon, c.lat]);
          if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
          const isSelCity = selectable && selectedCity === c.city;
          const r = 6 + Math.min(8, c.count * 2);
          return (
            <g
              key={`${c.provinceId}-${c.city}`}
              className={`nk-iran-map__marker ${selectable ? 'is-selectable' : ''} ${isSelCity ? 'is-selected' : ''}`}
              transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
              onClick={selectable && typeof onSelectCity === 'function' ? (e) => { e.stopPropagation(); onSelectCity(isSelCity ? '' : c.city); } : undefined}
              onMouseMove={selectable ? (e) => showTip(e, `${c.city} — ${FA_PROVINCE_BY_ID.get(c.provinceId)}`, `${faNum(c.count)} استاد`) : undefined}
              onMouseLeave={hideTip}
            >
              <title>{`${c.city} (${FA_PROVINCE_BY_ID.get(c.provinceId)}): ${faNum(c.count)} استاد فعال`}</title>
              <circle r={r + 5} fill="var(--accent)" opacity="0.22" />
              <circle r={r} fill="var(--accent)" stroke="var(--white)" strokeWidth="2" />
              <text y={r + 13} textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--primary-900)">
                {faNum(c.count)}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Tooltip — فارسی، clamp داخل کادر، مستقل از hover از طریق focus/چیپ‌ها */}
      {tip && (
        <div className="nk-map-tooltip" role="tooltip" style={{ left: tip.x, top: tip.y }}>
          <b>{tip.title}</b>
          <span>{tip.body}</span>
        </div>
      )}

      {/* Legend — رنگ‌ها با شمار متن منتقل می‌شوند */}
      <ul className="nk-iran-map__scale" aria-label="راهنمای رنگ شمار استادان">
        <li><span className="nk-iran-map__scale-swatch" data-bucket="empty" aria-hidden="true" /> بدون استاد</li>
        <li><span className="nk-iran-map__scale-swatch" data-bucket="low" aria-hidden="true" /> تا ۲</li>
        <li><span className="nk-iran-map__scale-swatch" data-bucket="mid" aria-hidden="true" /> تا ۶</li>
        <li><span className="nk-iran-map__scale-swatch" data-bucket="high" aria-hidden="true" /> بیشتر</li>
      </ul>

      {/* چیپ‌های استان‌های دارای استاد — معادل کامل کیبوردی/لمسی نقشه؛ استان‌های خالی از خود نقشه قابل انتخاب‌اند */}
      {selectable && (
        <ul className="nk-iran-map__legend" aria-label="انتخاب استان">
          {IRAN_GEO.provinces.filter((p) => countOf(p.id) > 0).map((p) => {
            const count = countOf(p.id);
            const isSel = selected === p.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={`nk-iran-map__chip ${isSel ? 'is-selected' : ''}`}
                  aria-pressed={isSel}
                  onClick={() => selectProvince(p.id)}
                  onMouseEnter={(e) => showTip(e, p.fa, count ? `${faNum(count)} استاد در نیمکت` : 'هنوز استادی ثبت نشده')}
                  onMouseLeave={hideTip}
                >
                  <b>{p.fa}</b>
                  {count > 0 && <span className="num">{faNum(count)} استاد</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
