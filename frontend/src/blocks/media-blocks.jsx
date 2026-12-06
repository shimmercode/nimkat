'use client';
/* Builder expansion (S8 owner-approved six-pack): public video embed, accordion,
   gallery (grid/slider), two-column CTA with image. Reuses existing DS classes
   and the generic HorizontalCarousel — no new dependency. */
import { useState } from 'react';
import HorizontalCarousel from '../components/HorizontalCarousel.jsx';
import { safeMarkup } from './safe-markup.js';

/* ---------- helpers ---------- */
const VIDEO_EMBED_PREFIXES = [
  'https://www.youtube.com/embed/',
  'https://www.youtube-nocookie.com/embed/',
  'https://player.vimeo.com/video/',
  'https://www.aparat.com/video/video/embed/',
];

function videoKind(src) {
  const s = String(src || '').trim();
  if (!s) return 'empty';
  if (/^https:\/\/[^\s]+$/i.test(s) && /\.(mp4|webm|ogg)(\?.*)?$/i.test(s)) return 'file';
  if (VIDEO_EMBED_PREFIXES.some((p) => s.startsWith(p))) return 'embed';
  return 'unsupported';
}

/* ---------- video ---------- */
export function VideoBlock({ node, editorPreview = false }) {
  const d = node.props;
  const kind = videoKind(d.src);
  const ratio = ['16/9', '4/3', '1/1'].includes(d.ratio) ? d.ratio : '16/9';
  return (
    <section className="section-tight">
      <div className="container">
        {d.heading ? (
          <div className="section-head"><div className="titles"><h2 className="section-title">{d.heading}</h2></div></div>
        ) : null}
        {kind === 'file' ? (
          <video
            className="nk-video-frame nk-video-media"
            style={{ aspectRatio: ratio.replace('/', ' / ') }}
            src={d.src}
            poster={d.poster || undefined}
            controls
            preload="metadata"
          />
        ) : kind === 'embed' ? (
          <div className="nk-video-frame nk-video-embed" style={{ aspectRatio: ratio.replace('/', ' / ') }}>
            <iframe
              src={d.src}
              title={d.ariaLabel || 'ویدیو'}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        ) : kind === 'unsupported' ? (
          editorPreview ? (
            <div className="nk-media-hint" role="status">لینک ویدیو پشتیبانی نمی‌شود؛ از لینک مستقیم فایل (mp4/webm) یا لینک امبد یوتیوب/آپارات/ویمیئو استفاده کنید.</div>
          ) : null
        ) : editorPreview ? (
          <div className="nk-media-hint" role="status">لینک ویدیو را از تنظیمات همین بلوک وارد کنید.</div>
        ) : null}
        {d.caption ? <p className="t-caption t-muted" style={{ marginTop: 10 }}>{d.caption}</p> : null}
      </div>
    </section>
  );
}

export const videoSpec = {
  type: 'video', label: 'ویدیو', category: 'رسانه',
  defaults: { heading: '', src: '', poster: '', ratio: '16/9', caption: '', ariaLabel: 'ویدیو' },
  fields: [
    { key: 'src', label: 'لینک ویدیو (mp4/webm یا امبد یوتیوب/آپارات/ویمیئو)', type: 'text' },
    { key: 'poster', label: 'تصویر پوستر (برای فایل ویدیو)', type: 'media' },
    { key: 'ratio', label: 'نسبت تصویر', type: 'select', options: ['16/9', '4/3', '1/1'] },
    { key: 'heading', label: 'عنوان (اختیاری)', type: 'text' },
    { key: 'caption', label: 'زیرنویس کوتاه (اختیاری)', type: 'text' },
    { key: 'ariaLabel', label: 'برچسب دسترس‌پذیری', type: 'text' },
  ],
};

/* ---------- accordion ---------- */
export function AccordionBlock({ node }) {
  const d = node.props;
  const items = Array.isArray(d.items) ? d.items : [];
  const [open, setOpen] = useState(d.openFirst ? 0 : -1);
  return (
    <section className="section-tight">
      <div className="container" style={{ maxWidth: 820 }}>
        {d.heading ? (
          <div className="section-head"><div className="titles"><span className="eyebrow">{d.eyebrow}</span><h2 className="section-title">{d.heading}</h2></div></div>
        ) : null}
        <div>
          {items.map((it, i) => (
            <div className={`faq-item ${open === i ? 'is-open' : ''}`} key={i} style={{ marginBottom: 12 }}>
              <button
                type="button"
                className="faq-q"
                aria-expanded={open === i}
                onClick={() => setOpen(open === i ? -1 : i)}
              >
                <span>{it.q}</span>
                <span className="pm" aria-hidden="true">{open === i ? '−' : '+'}</span>
              </button>
              <div className="faq-a">{it.a}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export const accordionSpec = {
  type: 'accordion', label: 'آکاردئون پرسش‌وپاسخ', category: 'کاربردی',
  defaults: {
    eyebrow: '', heading: '',
    openFirst: true,
    items: [
      { q: 'سوال اول این‌جا نوشته می‌شود؟', a: 'پاسخ کامل و کوتاه در همین کادر نمایش داده می‌شود.' },
      { q: 'سوال دوم؟', a: 'متن پاسخ دوم.' },
    ],
  },
  fields: [
    { key: 'eyebrow', label: 'عنوان کوچک (اختیاری)', type: 'text' },
    { key: 'heading', label: 'عنوان (اختیاری)', type: 'text' },
    { key: 'openFirst', label: 'باز بودن گزینهٔ اول', type: 'toggle' },
    {
      key: 'items', label: 'سوال‌ها', type: 'list', itemLabel: 'q',
      fields: [
        { key: 'q', label: 'سوال', type: 'text' },
        { key: 'a', label: 'پاسخ', type: 'textarea' },
      ],
    },
  ],
};

/* ---------- gallery ---------- */
export function GalleryBlock({ node }) {
  const d = node.props;
  const images = (Array.isArray(d.images) ? d.images : []).filter((im) => im && im.src);
  const cols = Math.min(4, Math.max(2, Number(d.columns) || 3));
  if (!images.length) {
    return node.props.editorPreview ? (
      <section className="section-tight"><div className="container"><div className="nk-media-hint" role="status">برای گالری، از تنظیمات بلوک چند تصویر اضافه کنید.</div></div></section>
    ) : null;
  }
  if (d.layout === 'slider') {
    return (
      <section className="section-tight">
        <div className="container">
          {d.heading ? <div className="section-head"><div className="titles"><h2 className="section-title">{d.heading}</h2></div></div> : null}
          <HorizontalCarousel className="nk-gallery-slider" trackClassName="nk-gallery-track" scrollStep={340}>
            {images.map((im, i) => (
              <figure className="nk-gallery-slide" key={i}>
                <img src={im.src} alt={im.alt || ''} loading="lazy" />
              </figure>
            ))}
          </HorizontalCarousel>
        </div>
      </section>
    );
  }
  return (
    <section className="section-tight">
      <div className="container">
        {d.heading ? <div className="section-head"><div className="titles"><h2 className="section-title">{d.heading}</h2></div></div> : null}
        <div className="nk-gallery-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {images.map((im, i) => (
            <figure className="nk-gallery-item" key={i}>
              <img src={im.src} alt={im.alt || ''} loading="lazy" />
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export const gallerySpec = {
  type: 'gallery', label: 'گالری تصاویر', category: 'رسانه',
  defaults: {
    heading: '', layout: 'grid', columns: 3,
    images: [
      { src: '', alt: '' },
      { src: '', alt: '' },
      { src: '', alt: '' },
    ],
  },
  fields: [
    { key: 'heading', label: 'عنوان (اختیاری)', type: 'text' },
    { key: 'layout', label: 'چیدمان', type: 'select', options: ['grid', 'slider'] },
    { key: 'columns', label: 'تعداد ستون (گرید)', type: 'number' },
    {
      key: 'images', label: 'تصاویر', type: 'list', itemLabel: 'alt',
      fields: [
        { key: 'src', label: 'تصویر', type: 'media' },
        { key: 'alt', label: 'متن جایگزین', type: 'text' },
      ],
    },
  ],
};

/* ---------- two-column CTA with image ---------- */
const CTA_VARIANTS = { primary: 'btn-primary', orange: 'btn-orange', outline: 'btn-outline', 'outline-green': 'btn-outline-green', ghost: 'btn-ghost' };

export function CtaMediaBlock({ node }) {
  const d = node.props;
  const tone = ['green', 'orange', 'soft'].includes(d.tone) ? d.tone : 'green';
  const side = d.imageSide === 'right' ? 'right' : 'left';
  const btnCls = CTA_VARIANTS[d.buttonVariant] || 'btn-primary';
  const image = String(d.image || '').trim();
  return (
    <section className="section-tight">
      <div className="container">
        <div className={`nk-cta-media nk-cta-media--${tone} ${image ? '' : 'no-image'} ${side === 'right' ? 'img-right' : ''}`}>
          {image ? (
            <div className="nk-cta-media-img">
              <img src={image} alt={d.imageAlt || ''} loading="lazy" />
            </div>
          ) : null}
          <div className="nk-cta-media-body">
            {d.eyebrow ? <span className="eyebrow">{d.eyebrow}</span> : null}
            <h3 className="t-h3">{d.title}</h3>
            {d.text ? <p dangerouslySetInnerHTML={{ __html: safeMarkup(d.text) }} style={{ lineHeight: 2.1 }} /> : null}
            {d.buttonLabel ? (
              d.buttonHref && d.buttonHref.startsWith('/') ? (
                <a className={`btn ${btnCls}`} href={d.buttonHref}>{d.buttonLabel}</a>
              ) : (
                <a className={`btn ${btnCls}`} href={d.buttonHref || '#'}>{d.buttonLabel}</a>
              )
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

export const ctaMediaSpec = {
  type: 'cta-media', label: 'دعوت به اقدام دو‌ستونه با تصویر', category: 'کاربردی',
  defaults: {
    eyebrow: 'پیشنهاد ویژه', title: 'یادگیری را از همین امروز شروع کنید',
    text: 'اولین جلسه با ضمانت تغییر استاد؛ پرداخت امن و بازگشت وجه تا ۲۴ ساعت قبل از کلاس.',
    buttonLabel: 'شروع رزرو کلاس', buttonHref: '/classes', buttonVariant: 'orange',
    image: '', imageAlt: '', imageSide: 'left', tone: 'green',
  },
  fields: [
    { key: 'eyebrow', label: 'نشان بالای عنوان', type: 'text' },
    { key: 'title', label: 'عنوان', type: 'text' },
    { key: 'text', label: 'توضیح', type: 'textarea' },
    { key: 'buttonLabel', label: 'متن دکمه', type: 'text' },
    { key: 'buttonHref', label: 'لینک دکمه', type: 'text' },
    { key: 'buttonVariant', label: 'سبک دکمه', type: 'select', options: ['orange', 'primary', 'outline', 'outline-green', 'ghost'] },
    { key: 'image', label: 'تصویر', type: 'media' },
    { key: 'imageAlt', label: 'متن جایگزین تصویر', type: 'text' },
    { key: 'imageSide', label: 'سمت تصویر', type: 'select', options: ['left', 'right'] },
    { key: 'tone', label: 'لحن رنگی', type: 'select', options: ['green', 'orange', 'soft'] },
  ],
};
