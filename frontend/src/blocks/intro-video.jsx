'use client';
/* Intro video placeholder block — Nimkat intro section as a text-free video placeholder.
   Owner decision (S8): the section must show ONLY a thumbnail + play button — no visible writing.
   Default render uses a pure-CSS brand poster (green/orange blobs); a real poster image or
   video link can be attached later via the visual editor fields. */
import { toast } from '../utils/toast.js';

export function IntroVideoBlock({ node, editorPreview = false }) {
  const d = node.props;
  const poster = String(d.poster || '').trim();
  const videoHref = String(d.videoHref || '').trim();

  const onPlay = () => {
    if (editorPreview) return;
    if (videoHref) window.open(videoHref, '_blank', 'noopener');
    else toast('ویدیوی معرفی به‌زودی در همین بخش پخش می‌شود', 'ok');
  };

  return (
    <section className="section-tight nk-intro-video" id="intro-video">
      <div className="container">
        {d.heading ? (
          <div className="section-head" style={{ justifyContent: 'center', textAlign: 'center' }}>
            <div className="titles">
              <h2 className="section-title">{d.heading}</h2>
            </div>
          </div>
        ) : null}
        <div className={`nk-video-frame ${poster ? 'has-poster' : ''}`} data-testid="intro-video-placeholder">
          {poster ? <img className="nk-video-poster" src={poster} alt="" loading="lazy" /> : null}
          <span className="nk-video-blob nk-video-blob--green" aria-hidden="true" />
          <span className="nk-video-blob nk-video-blob--orange" aria-hidden="true" />
          <button
            type="button"
            className="nk-video-play"
            aria-label={d.ariaLabel || 'پخش ویدیوی معرفی نیمکت'}
            onClick={onPlay}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M8.5 5.7c0-1.1 1.2-1.8 2.1-1.2l9 6.3c.9.6.9 1.9 0 2.5l-9 6.3c-.9.6-2.1-.1-2.1-1.2V5.7Z" fill="currentColor" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}

export const introVideoSpec = {
  type: 'intro-video', label: 'ویدیو معرفی نیمکت', category: 'ویژه',
  defaults: {
    heading: '',
    poster: '',
    videoHref: '',
    ariaLabel: 'پخش ویدیوی معرفی نیمکت',
  },
  fields: [
    { key: 'poster', label: 'تصویر پوستر (اختیاری — خالی = پوستر برند بدون متن)', type: 'media' },
    { key: 'videoHref', label: 'لینک ویدیو (اختیاری)', type: 'text' },
    { key: 'heading', label: 'عنوان (پیش‌فرض خالی = بدون نوشته)', type: 'text' },
    { key: 'ariaLabel', label: 'برچسب دسترس‌پذیری دکمه پخش', type: 'text' },
  ],
};
