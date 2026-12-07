'use client';
import { faNum } from '../utils/fa.js';

/* نقشهٔ جغرافیایی واقعی ایران + پراکندگی اساتید (سند ۲۰ آبان B-A8).
   - شکل ایران از مختصات جغرافیایی واقعی مرزها ترسیم می‌شود (SVG داخلی، بدون وابستگی خارجی).
   - نشانگرها «شمار تجمیعی» اساتید هر استان را نشان می‌دهند؛ موقعیت دقیق هیچ استادی فاش نمی‌شود.
   - مأموریت ۲۷ (بازیابی تجربهٔ کامل به انتخاب مالک): نشانگر و چیپ استان قابل انتخاب‌اند —
     با انتخاب استان، فهرست واقعی استادان همان استان (بر اساس همان مناطق عمومیِ ثبت‌شده در
     پروفایل‌شان) زیر نقشه نمایش داده می‌شود و می‌توان به پروفایل استاد رفت.
   - دسترس‌پذیری: نشانگرها aria-label و title؛ چیپ‌ها دکمهٔ واقعی با aria-pressed. */

/* مرز تقریبی ایران (lon,lat) در جهت عقربه‌های ساعت — ساده‌سازی‌شده اما با شکل واقعی. */
const IRAN_OUTLINE = [
  [44.0, 39.4], [44.4, 38.9], [44.6, 38.4], [44.2, 38.0], [44.8, 37.6], [45.4, 37.1], [45.9, 36.9],
  [46.1, 36.3], [45.6, 35.9], [45.7, 35.5], [46.1, 35.1], [46.5, 34.5], [47.3, 34.2], [47.5, 33.7],
  [47.9, 33.0], [47.7, 32.5], [48.0, 32.0], [48.5, 31.8], [48.9, 31.3], [48.6, 30.9], [48.9, 30.4],
  [49.4, 30.0], [49.9, 29.4], [50.3, 28.9], [50.9, 28.3], [51.5, 28.0], [52.0, 27.8], [52.6, 27.4],
  [53.2, 27.0], [54.0, 26.7], [54.9, 26.7], [55.7, 26.9], [56.3, 27.1], [56.9, 27.4], [57.5, 27.9],
  [58.3, 28.3], [59.1, 28.5], [60.0, 28.6], [60.8, 28.4], [61.6, 28.3], [62.3, 28.2], [62.7, 28.7],
  [63.2, 29.4], [64.1, 29.5], [64.8, 29.4], [65.8, 29.7], [66.3, 29.9], [66.9, 29.7], [67.5, 29.4],
  [68.2, 29.6], [68.8, 29.4], [69.5, 29.7], [69.7, 30.3], [70.4, 31.0], [70.6, 31.8], [71.2, 32.9],
  [71.4, 33.3], [71.0, 33.5], [70.7, 34.0], [70.8, 34.7], [71.5, 35.7], [71.4, 36.1], [70.7, 36.5],
  [69.9, 36.6], [68.9, 36.9], [68.4, 37.5], [67.7, 37.7], [66.5, 37.4], [65.5, 37.0], [64.5, 37.1],
  [63.3, 37.3], [62.7, 37.5], [61.7, 37.6], [60.4, 37.9], [59.3, 37.9], [58.0, 37.7], [57.2, 38.0],
  [56.3, 38.1], [55.1, 38.1], [54.0, 38.0], [53.5, 37.6], [53.9, 37.0], [53.0, 36.9], [52.6, 36.6],
  [51.9, 36.7], [51.0, 36.7], [50.1, 37.3], [49.1, 37.6], [48.9, 38.3], [48.0, 38.5], [47.7, 39.4],
  [48.0, 39.7], [47.0, 39.7], [46.1, 38.9], [45.5, 39.2], [45.0, 39.7], [44.8, 39.7], [44.4, 39.4],
];

const project = ([lon, lat]) => [Math.round((lon - 43.8) * 39.2), Math.round((41.5 - lat) * 44.4)];

export default function IranMap({ provinces = [], selected = '', onSelectProvince = null }) {
  const path = IRAN_OUTLINE.map(project);
  const d = path.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ') + ' Z';
  const selectable = typeof onSelectProvince === 'function';
  return (
    <div className="nk-iran-map">
      <svg
        viewBox="0 0 1100 700"
        role="img"
        aria-label={`نقشهٔ ایران — نمایش شمار استادان به تفکیک استان در ${faNum(provinces.length)} استان`}
        className="nk-iran-map__svg"
        focusable="false"
      >
        <path d={d} fill="var(--secondary-50)" stroke="var(--primary)" strokeWidth="3" strokeLinejoin="round" opacity="0.9" />
        {provinces.map(({ province, count, lat, lon }) => {
          const [x, y] = project([lon, lat]);
          const r = 7 + Math.min(9, count * 2);
          return (
            <g
              key={province}
              className={`nk-iran-map__marker ${selectable && selected === province ? 'is-selected' : ''} ${selectable ? 'is-selectable' : ''}`}
              transform={`translate(${x} ${y})`}
              onClick={selectable ? () => onSelectProvince(selected === province ? '' : province) : undefined}
            >
              <title>{`${province}: ${faNum(count)} استاد فعال`}</title>
              <circle r={r + 5} fill="var(--accent)" opacity="0.22" />
              <circle r={r} fill="var(--accent)" stroke="var(--white)" strokeWidth="2" />
              <text y={r + 13} textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--primary-900)">
                {faNum(count)}
              </text>
            </g>
          );
        })}
      </svg>
      {provinces.length > 0 && (
        <ul className="nk-iran-map__legend" aria-label="شمار استادان به تفکیک استان">
          {provinces.map(({ province, count }) => {
            const isSel = selectable && selected === province;
            const inner = (
              <>
                <b>{province}</b>
                <span className="num">{faNum(count)} استاد</span>
              </>
            );
            return (
              <li key={province}>
                {selectable ? (
                  <button
                    type="button"
                    className={`nk-iran-map__chip ${isSel ? 'is-selected' : ''}`}
                    aria-pressed={isSel}
                    onClick={() => onSelectProvince(selected === province ? '' : province)}
                  >
                    {inner}
                  </button>
                ) : (
                  <span className="nk-iran-map__chip">{inner}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
