'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { Link } from '../routing/navigation';
import { faNum } from '../utils/fa.js';
import IranMap from './IranMap.jsx';
import Mascot from './Mascot.jsx';
import IRAN_GEO from '../data/iran-provinces.json';

/* بخش «پراکندگی استادان» صفحهٔ اصلی (سند ۲۰ آبان B-A8 + مأموریت نقشهٔ دقیق):
   دادهٔ واقعی و سبک از /api/teachers/distribution (فقط شمار تجمیعی به تفکیک شناسهٔ استان)؛
   فهرست استادان استان انتخابی با /api/teachers/by-area (فقط فیلدهای عمومی، صفحه‌بندی ۱۲تایی).
   حالت‌ها: Loading (اسکلت) / Empty کل / Empty استان / Partial (نامشخص/آنلاین جدا) /
   Error با Retry بدون reload / Offline (همان مسیر خطا). بدون هیچ دادهٔ نمایشی. */

const PAGE_LIMIT = 12;
/* نام فارسی همهٔ ۳۱ استان (از دادهٔ هندسهٔ Natural Earth) — برای استان‌هایی که
   هنوز استادی ندارند و در پاسخ توزیع نیستند (Empty Province صادقانه). */
const PROVINCE_FA = new Map(IRAN_GEO.provinces.map((p) => [p.id, p.fa]));

const offlineMessage = (e) =>
  e?.message === 'Failed to fetch' || e?.name === 'TypeError'
    ? 'ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.'
    : e?.message || 'خطا در دریافت دادهٔ نقشه';

export default function TeachersMapSection() {
  const [state, setState] = useState({ status: 'loading', provinces: [], counts: {}, cities: [], onlineOnly: 0, unmatched: 0, total: 0, error: '' });
  const [selected, setSelected] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [list, setList] = useState({ status: 'idle', provinceId: '', provinceName: '', city: '', items: [], total: 0, hasMore: false, offset: 0, error: '' });
  const listRequest = useRef(0);

  const load = useCallback(() => {
    setState((s) => ({ ...s, status: s.provinces.length ? 'ready' : 'loading', error: '' }));
    api('/teachers/distribution')
      .then((d) => {
        const counts = {};
        const cities = [];
        for (const p of d.provinces || []) {
          counts[p.id] = p.count;
          for (const c of p.cities || []) cities.push({ ...c, provinceId: p.id });
        }
        cities.sort((a, b) => (b.count - a.count) || a.city.localeCompare(b.city, 'fa'));
        setState({ status: 'ready', provinces: d.provinces || [], counts, cities, onlineOnly: d.onlineOnly || 0, unmatched: d.unmatched || 0, total: d.total || 0, error: '' });
      })
      .catch((e) => setState((s) => ({ ...s, status: 'error', error: offlineMessage(e) })));
  }, []);

  useEffect(() => { load(); }, [load]);

  /* فهرست استادان استان/شهر انتخابی — صفحه‌بندی واقعی، بدون ارسال همهٔ استادان */
  const fetchList = useCallback((provinceId, provinceName, city = '', offset = 0, append = false) => {
    const reqId = ++listRequest.current;
    setList((s) => ({ ...s, status: append ? 'appending' : 'loading', provinceId, provinceName: provinceName || PROVINCE_FA.get(provinceId) || '', city, error: '' }));
    const q = new URLSearchParams({ provinceId, limit: String(PAGE_LIMIT), offset: String(offset) });
    if (city) q.set('city', city);
    api(`/teachers/by-area?${q.toString()}`)
      .then((d) => {
        if (reqId !== listRequest.current) return;
        setList((s) => ({
          ...s, status: 'ready', provinceId, provinceName: d.name || s.provinceName, city,
          items: append ? [...s.items, ...(d.items || [])] : (d.items || []),
          total: d.total || 0, hasMore: !!d.hasMore, offset: offset + (d.items || []).length,
        }));
      })
      .catch((e) => {
        if (reqId !== listRequest.current) return;
        setList((s) => ({ ...s, status: 'error', error: offlineMessage(e) }));
      });
  }, []);

  const onSelectProvince = (id) => {
    setSelected(id);
    setSelectedCity('');
    if (!id) { setList({ status: 'idle', provinceId: '', provinceName: '', city: '', items: [], total: 0, hasMore: false, offset: 0, error: '' }); return; }
    const name = state.provinces.find((p) => p.id === id)?.name || PROVINCE_FA.get(id) || '';
    fetchList(id, name, '', 0);
  };

  /* انتخاب نشانگر شهر → استانِ همان شهر هم انتخاب می‌شود (کلیک مستقیم روی شهر بدون انتخاب قبلی استان) */
  const onSelectCity = (city) => {
    setSelectedCity(city);
    if (!city) { fetchList(selected, list.provinceName, '', 0); return; }
    const info = state.cities.find((c) => c.city === city);
    const pid = info?.provinceId || selected;
    const name = state.provinces.find((p) => p.id === pid)?.name || PROVINCE_FA.get(pid) || '';
    if (pid !== selected) setSelected(pid);
    fetchList(pid, name, city, 0);
  };

  const selectedProvince = state.status === 'ready' ? state.provinces.find((p) => p.id === selected) : null;
  const provinceCount = selected ? state.counts[selected] || 0 : 0;

  return (
    <section className="section-tight" id="teachers-map" aria-labelledby="teachers-map-title">
      <div className="container">
        <div className="section-head">
          <div className="titles">
            <span className="eyebrow green">نقشهٔ ایران</span>
            <h2 className="section-title" id="teachers-map-title">استادان نیمکت کجای ایران هستند؟</h2>
            <p className="t-muted" style={{ marginTop: 6 }}>
              استان را روی نقشه یا از فهرست انتخاب کنید و استادان همان استان را ببینید؛ موقعیت دقیق هیچ استادی فاش نمی‌شود.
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
            <button type="button" className="btn btn-outline" onClick={load}>تلاش مجدد</button>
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
            <IranMap
              counts={state.counts}
              selected={selected}
              selectedCity={selectedCity}
              cities={state.cities}
              onSelectProvince={onSelectProvince}
              onSelectCity={onSelectCity}
            />
            {selected && (
              <div className="nk-map-teachers" role="region" aria-label={list.provinceName ? `استادان استان ${list.provinceName}` : 'اطلاعات استان'}>
                <h3>
                  {selectedCity
                    ? <>استادان <b>{selectedCity}</b> — استان {list.provinceName}</>
                    : <>استادان استان <b>{list.provinceName}</b></>}
                  {list.status !== 'loading' && (
                    <span className="num nk-map-teachers__count">{faNum(list.total)} استاد</span>
                  )}
                  {selectedCity && (
                    <button type="button" className="nk-map-teachers__back" onClick={() => onSelectCity('')}>
                      همهٔ شهرهای استان {list.provinceName}
                    </button>
                  )}
                  <button type="button" className="nk-map-teachers__back" onClick={() => onSelectProvince('')}>
                    بازگشت به همهٔ استان‌ها ✕
                  </button>
                </h3>

                {list.status === 'loading' && (
                  <div className="nk-map-list-loading" role="status" aria-label="در حال دریافت فهرست استادان">
                    <div className="nk-skeleton nk-map-list-skeleton" />
                    <div className="nk-skeleton nk-map-list-skeleton" />
                  </div>
                )}

                {list.status === 'error' && (
                  <div role="alert" className="nk-map-list-error">
                    <p>{list.error}</p>
                    <button type="button" className="btn btn-outline" onClick={() => fetchList(selected, list.provinceName, selectedCity, 0)}>تلاش مجدد</button>
                  </div>
                )}

                {list.status !== 'loading' && list.status !== 'error' && list.items.length === 0 && (
                  <div className="nk-map-empty nk-map-empty--province">
                    <Mascot size={56} label={`ماسکات نیمکت؛ استان ${list.provinceName} بدون استاد`} />
                    <p>
                      {selectedCity
                        ? `هنوز استادی برای شهر ${selectedCity} ثبت نشده است؛ استادان دیگر این استان را ببینید.`
                        : `هنوز استادی در استان ${list.provinceName} ثبت نشده است.`}
                    </p>
                    {selectedCity && (
                      <button type="button" className="btn btn-outline" onClick={() => onSelectCity('')}>همهٔ شهرهای استان {list.provinceName}</button>
                    )}
                  </div>
                )}

                {list.items.length > 0 && (
                  <ul className="nk-map-teachers__list">
                    {list.items.map((t) => (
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
                            <small>{t.subject}{t.level ? ` · ${t.level}` : ''}{t.city ? ` · ${t.city}` : ''}</small>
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
                )}

                {list.hasMore && list.status !== 'loading' && (
                  <div style={{ marginTop: 12, textAlign: 'center' }}>
                    <button type="button" className="btn btn-outline" onClick={() => fetchList(selected, list.provinceName, selectedCity, list.offset, true)}>
                      نمایش استادان بیشتر
                    </button>
                  </div>
                )}
              </div>
            )}
            {(state.onlineOnly > 0 || state.unmatched > 0) && (
              <p className="nk-map-online-note" style={{ marginTop: 12 }}>
                {state.onlineOnly > 0 && (
                  <><b className="num">{faNum(state.onlineOnly)}</b> استاد فقط آنلاین تدریس می‌کنند و به هیچ منطقه‌ای محدود نیستند.{' '}</>
                )}
                {state.unmatched > 0 && (
                  <><b className="num">{faNum(state.unmatched)}</b> استاد محدودهٔ قابل تشخیصی ثبت نکرده‌اند و در هیچ استانی شمرده نمی‌شوند.</>
                )}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
