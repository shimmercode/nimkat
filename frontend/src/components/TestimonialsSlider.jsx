'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../api.js';
import { faNum } from '../utils/fa.js';
import { IconArrowLeft, IconArrowRight, IconStar } from './icons.jsx';
import Mascot from './Mascot.jsx';

/* اسلایدر نظرات کاربران (سند ۲۰ آبان B-A8):
   فقط نظرات «تأییدشده» از API واقعی (/api/testimonials).
   کنترل دستی (دکمه‌ها + نقطه‌ها + scroll-snap لمسی)؛ بدون autoplay تا reduced-motion
   همیشه رعایت باشد؛ حالت‌های Loading / Empty / Error کامل. */
export default function TestimonialsSlider() {
  const [state, setState] = useState({ status: 'loading', items: [], error: '' });
  const [index, setIndex] = useState(0);
  const trackRef = useRef(null);

  useEffect(() => {
    let alive = true;
    api('/testimonials')
      .then((d) => alive && setState({ status: d.items?.length ? 'ready' : 'empty', items: d.items || [], error: '' }))
      .catch((e) => alive && setState({ status: 'error', items: [], error: e?.message === 'Failed to fetch' ? 'ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.' : (e?.message || 'خطا در دریافت نظرات') }));
    return () => { alive = false; };
  }, []);

  const goTo = useCallback((i) => {
    const track = trackRef.current;
    const n = state.items.length;
    const next = Math.max(0, Math.min(i, n - 1));
    setIndex(next);
    if (track && n > 0) {
      // جهت‌مستقل از RTL/LTR و موتور مرورگر: نگاشت تناسبی روی کل بازهٔ scrollLeft
      const max = track.scrollWidth - track.clientWidth;
      const target = n > 1 ? (max * next) / (n - 1) : 0;
      track.scrollTo({ left: target, behavior: 'smooth' });
    }
  }, [state.items.length]);

  if (state.status === 'loading') {
    return (
      <div className="nk-t-slider nk-t-slider--loading" role="status">
        <div className="nk-t-card nk-skeleton" />
        <div className="nk-t-card nk-skeleton" />
        <div className="nk-t-card nk-skeleton" />
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="nk-t-slider nk-t-slider--error" role="alert">
        <Mascot size={64} mood="worried" label="ماسکات نیمکت در حالت خطا" />
        <p>{state.error}</p>
        <button type="button" className="btn btn-outline" onClick={() => window.location.reload()}>
          تلاش مجدد
        </button>
      </div>
    );
  }
  if (state.status === 'empty') {
    return (
      <div className="nk-t-slider nk-t-slider--empty">
        <Mascot size={72} label="ماسکات خرگوش نیمکت" />
        <p>هنوز نظری تأییدشده ثبت نشده است؛ اولین تجربهٔ شما می‌تواند اینجا بدرخشد.</p>
      </div>
    );
  }

  const cardWidth = 340;
  return (
    <div className="nk-t-slider-wrap">
      <div
        ref={trackRef}
        className="nk-t-slider"
        role="region"
        aria-label="نظرات تأییدشدهٔ کاربران نیمکت"
        aria-live="polite"
      >
        {state.items.map((t, i) => (
          <figure className={`nk-t-card tint-${t.color || 'green'}`} key={i} aria-hidden={i !== index}>
            <div className="nk-t-card__stars" aria-label={`امتیاز ${faNum(t.rating)} از ۵`}>
              {Array.from({ length: 5 }).map((_, s) => (
                <IconStar key={s} size={15} className={s < (t.rating || 0) ? 'is-on' : ''} />
              ))}
            </div>
            <blockquote>{t.text}</blockquote>
            <figcaption>
              <span className="nk-t-avatar" aria-hidden="true">{t.letter || t.name?.[0]}</span>
              <b>{t.name}</b>
              <small>{t.role}</small>
              {t.classLabel && <small className="nk-t-card__class">{t.classLabel}</small>}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="nk-t-nav">
        <button
          type="button"
          className="btn-icon-round"
          aria-label="نظر قبلی"
          disabled={index === 0}
          onClick={() => goTo(index - 1)}
        >
          <IconArrowRight size={18} />
        </button>
        <div className="nk-t-dots" role="tablist" aria-label="انتخاب نظر">
          {state.items.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`نظر ${faNum(i + 1)} از ${faNum(state.items.length)}`}
              className={`nk-t-dot ${i === index ? 'is-active' : ''}`}
              onClick={() => goTo(i)}
            />
          ))}
        </div>
        <button
          type="button"
          className="btn-icon-round"
          aria-label="نظر بعدی"
          disabled={index === state.items.length - 1}
          onClick={() => goTo(index + 1)}
        >
          <IconArrowLeft size={18} />
        </button>
      </div>
    </div>
  );
}
