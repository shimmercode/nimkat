'use client';
import { useState, useEffect } from 'react';
import { api } from '../api.js';
import { Link } from '../routing/navigation';
import { faNum } from '../utils/fa.js';
import IranMap from './IranMap.jsx';
import Mascot from './Mascot.jsx';

/* بخش «پراکندگی استادان» صفحهٔ اصلی (سند ۲۰ آبان B-A8):
   دادهٔ واقعی از /api/teachers/distribution (بر پایهٔ teachers.areas در DB).
   مأموریت ۲۷ — بازیابی تجربهٔ کامل: انتخاب استان → فهرست واقعی استادان همان استان
   (id/name از همان مناطق عمومیِ پروفایل) → انتخاب استاد و رفتن به پروفایل.
   حالت‌های Loading/Empty/Error کامل؛ بدون دادهٔ نمایشی. */
export default function TeachersMapSection() {
  const [state, setState] = useState({ status: 'loading', provinces: [], onlineOnly: 0, total: 0, error: '' });
  const [selected, setSelected] = useState('');

  useEffect(() => {
    let alive = true;
    api('/teachers/distribution')
      .then((d) => alive && setState({ status: 'ready', error: '', ...d }))
      .catch((e) => alive && setState((s) => ({ ...s, status: 'error', error: e?.message === 'Failed to fetch' ? 'ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.' : (e?.message || 'خطا در دریافت دادهٔ نقشه') })));
    return () => { alive = false; };
  }, []);

  const selectedProvince = state.status === 'ready' ? state.provinces.find((p) => p.province === selected) : null;

  return (
    <section className="section-tight" id="teachers-map" aria-labelledby="teachers-map-title">
      <div className="container">
        <div className="section-head">
          <div className="titles">
            <span className="eyebrow green">نقشهٔ ایران</span>
            <h2 className="section-title" id="teachers-map-title">استادان نیمکت کجای ایران هستند؟</h2>
            <p className="t-muted" style={{ marginTop: 6 }}>
              استان را انتخاب کنید و استادان همان استان را ببینید؛ موقعیت دقیق هیچ استادی فاش نمی‌شود.
            </p>
          </div>
          {state.status === 'ready' && state.total > 0 && (
            <div className="testi-score">
              <div className="testi-score__row">
                <b className="num">{faNum(state.total)}</b>
                <small>استاد ثبت‌شده</small>
              </div>
            </div>
          )}
        </div>

        {state.status === 'loading' && (
          <div className="nk-map-loading" role="status" aria-label="در حال دریافت نقشه">
            <div className="nk-skeleton nk-map-skeleton" />
          </div>
        )}

        {state.status === 'error' && (
          <div className="nk-map-empty" role="alert">
            <Mascot size={64} mood="worried" label="ماسکات نیمکت در حالت خطا" />
            <p>{state.error}</p>
            <button type="button" className="btn btn-outline" onClick={() => window.location.reload()}>تلاش مجدد</button>
          </div>
        )}

        {state.status === 'ready' && state.provinces.length === 0 && (
          <div className="nk-map-empty">
            <Mascot size={84} label="ماسکات خرگوش نیمکت" />
            <p>هنوز استادی محدودهٔ حضوری ثبت نکرده است؛ اما می‌توانید همین حالا از کلاس‌های آنلاین استفاده کنید.</p>
            <Link to="/classes" className="btn btn-primary">مشاهدهٔ کلاس‌های آنلاین</Link>
          </div>
        )}

        {state.status === 'ready' && state.provinces.length > 0 && (
          <>
            <IranMap provinces={state.provinces} selected={selected} onSelectProvince={setSelected} />
            {selectedProvince && (
              <div className="nk-map-teachers" role="region" aria-label={`استادان استان ${selectedProvince.province}`}>
                <h3>
                  استادان استان <b>{selectedProvince.province}</b>
                  <span className="num nk-map-teachers__count">{faNum(selectedProvince.count)} استاد</span>
                </h3>
                <ul className="nk-map-teachers__list">
                  {selectedProvince.teachers.map((t) => (
                    <li key={t.id}>
                      <Link to={`/teachers/${t.id}`} className="nk-map-teacher nk-map-teacher-card">
                        <img
                          className="nk-map-teacher-card__avatar"
                          src={`/images/avatars/teacher-${((t.id - 1) % 7) + 1}.svg`}
                          alt={`آواتار استاد ${t.name}`}
                          loading="lazy"
                        />
                        <span className="nk-map-teacher-card__body">
                          <b>{t.name}</b>
                          <small>{t.subject}{t.level ? ` · ${t.level}` : ''}</small>
                          <span className="nk-map-teacher-card__meta">
                            <span className="num nk-map-teacher-card__rating">★ {faNum(t.rating)}</span>
                            <span>({faNum(t.reviews_count)} نظر)</span>
                          </span>
                        </span>
                        <span className="nk-map-teacher-card__go" aria-hidden="true">←</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {state.onlineOnly > 0 && (
              <p className="nk-map-online-note" style={{ marginTop: 12 }}>
                <b className="num">{faNum(state.onlineOnly)}</b> استاد هم فقط آنلاین تدریس می‌کنند و به هیچ منطقه‌ای محدود نیستند.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
