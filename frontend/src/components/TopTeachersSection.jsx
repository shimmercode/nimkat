'use client';
import { useState, useEffect } from 'react';
import { api } from '../api.js';
import { Link } from '../routing/navigation';
import { faNum } from '../utils/fa.js';
import { IconArrowLeft, IconStar } from './icons.jsx';

/* B-S4 (سند ۲۰ آبان): پیشنهاد استادان صفحهٔ اصلی — «سه برتر + سه سفارشی»
   فقط از API واقعی (/api/teachers/suggestions)؛ حالت‌های loading/empty/error کامل؛
   هیچ دادهٔ نمایشی جعلی در کارت‌ها نیست. */
const faScore = (v) => faNum(String(v ?? '').replace('.', '٫'));

function TeacherSuggestionCard({ t, tone }) {
  return (
    <Link to={`/teachers/${t.id}`} className={`nk-sugg-card ${tone === 'dark' ? 'is-top' : ''}`}>
      <span className={`nk-sugg-badge ${tone === 'dark' ? 'is-dark' : 'is-soft'}`}>{t.badge}</span>
      <b className="nk-sugg-name">{t.name}</b>
      <small className="nk-sugg-subject">{t.subject}{t.level ? ` · ${t.level}` : ''}</small>
      <span className="nk-sugg-stats">
        <span className="nk-sugg-rating" aria-label={`امتیاز ${faScore(t.rating)} از ۵`}>
          <IconStar size={14} className="is-on" />
          {faScore(t.rating)}
          <small>({faNum(t.reviews_count)} نظر)</small>
        </span>
        <span>{faNum(t.students)} شاگرد</span>
        {t.price ? <span>{faNum(t.price)} تومان / جلسه</span> : null}
      </span>
      {Array.isArray(t.badges) && t.badges.length > 0 && (
        <span className="nk-sugg-tags">{t.badges.slice(0, 2).map((b) => <em key={b}>{b}</em>)}</span>
      )}
    </Link>
  );
}

export default function TopTeachersSection() {
  const [state, setState] = useState({ status: 'loading', top: [], custom: [], error: '' });

  useEffect(() => {
    let alive = true;
    api('/teachers/suggestions')
      .then((d) => alive && setState({ status: (d.top?.length || d.custom?.length) ? 'ready' : 'empty', top: d.top || [], custom: d.custom || [], error: '' }))
      .catch((e) => alive && setState({ status: 'error', top: [], custom: [], error: e?.message === 'Failed to fetch' ? 'ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.' : (e?.message || 'خطا در دریافت پیشنهادها') }));
    return () => { alive = false; };
  }, []);

  return (
    <section className="section" id="top-teachers" aria-labelledby="top-teachers-title">
      <div className="container">
        <div className="section-head">
          <div className="titles">
            <span className="eyebrow orange">پیشنهاد استادان</span>
            <h2 className="section-title" id="top-teachers-title">
              سه برتر و سه پیشنهاد <span className="hl-orange">سفارشی نیمکت</span>
            </h2>
          </div>
          <div className="head-arrows" style={{ display: 'flex', gap: 10 }}>
            <button className="btn-icon-round" type="button" aria-label="اساتید برتر: جلسهٔ پیش" onClick={(e) => e.currentTarget.closest('.container')?.querySelector('.row-scroll')?.scrollBy({ left: 320, behavior: 'smooth' })}>›</button>
            <button className="btn-icon-round" type="button" aria-label="اساتید برتر: جلسهٔ بعد" onClick={(e) => e.currentTarget.closest('.container')?.querySelector('.row-scroll')?.scrollBy({ left: -320, behavior: 'smooth' })}>‹</button>
          </div>
        </div>

        {state.status === 'loading' && (
          <div className="row-scroll" role="status" aria-label="در حال دریافت پیشنهادها">
            {[0, 1, 2].map((i) => <div key={i} className="nk-sugg-card nk-skeleton" style={{ minHeight: 150 }} />)}
          </div>
        )}

        {state.status === 'error' && (
          <div className="nk-sugg-empty" role="alert">
            <p>{state.error}</p>
            <button type="button" className="btn btn-outline" onClick={() => window.location.reload()}>تلاش مجدد</button>
          </div>
        )}

        {state.status === 'empty' && (
          <div className="nk-sugg-empty">
            <p>هنوز استادی برای پیشنهاد ثبت نشده است؛ به‌زودی برترین‌ها اینجا دیده می‌شوند.</p>
            <Link to="/classes" className="btn btn-orange">مشاهدهٔ کلاس‌ها</Link>
          </div>
        )}

        {state.status === 'ready' && (
          <>
            {state.top.length > 0 && (
              <>
                <h3 className="nk-sugg-group-title">سه برتر</h3>
                <div className="row-scroll">
                  {state.top.map((t) => <TeacherSuggestionCard key={`top-${t.id}`} t={t} tone="dark" />)}
                </div>
              </>
            )}
            {state.custom.length > 0 && (
              <>
                <h3 className="nk-sugg-group-title">سه پیشنهاد سفارشی نیمکت</h3>
                <div className="row-scroll">
                  {state.custom.map((t) => <TeacherSuggestionCard key={`custom-${t.id}`} t={t} tone="soft" />)}
                </div>
              </>
            )}
            <div style={{ textAlign: 'center', marginTop: 32 }}>
              <Link to="/classes" className="btn btn-orange btn-lg">
                شروع رزرو کلاس با این اساتید <IconArrowLeft size={19} />
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
