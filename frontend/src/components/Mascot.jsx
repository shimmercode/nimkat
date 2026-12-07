'use client';
/* ماسکات خرگوش نیمکت — هویت بصری اختصاصی (سند ۲۰ آبان B-A6/B-A8).
   SVG داخلی بدون وابستگی خارجی؛ فقط در جای مناسب (حالت‌های خالی و دعوت) استفاده می‌شود
   تا از تکرار افراطی پرهیز شود. رنگ‌ها از توکن‌های سیستم طراحی می‌آیند. */
export default function Mascot({ size = 72, label = 'ماسکات خرگوش نیمکت', mood = 'happy' }) {
  const earFill = 'var(--secondary-50)';
  const bodyFill = 'var(--white)';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      role="img"
      aria-label={label}
      focusable="false"
      className="nk-mascot"
    >
      {/* ears */}
      <ellipse cx="38" cy="20" rx="7.5" ry="17" fill={earFill} stroke="var(--primary)" strokeWidth="2.5" transform="rotate(-8 38 20)" />
      <ellipse cx="58" cy="20" rx="7.5" ry="17" fill={earFill} stroke="var(--primary)" strokeWidth="2.5" transform="rotate(8 58 20)" />
      {/* head */}
      <circle cx="48" cy="52" r="26" fill={bodyFill} stroke="var(--primary)" strokeWidth="2.5" />
      {/* cheeks */}
      <circle cx="36" cy="58" r="5" fill="var(--accent-50)" />
      <circle cx="60" cy="58" r="5" fill="var(--accent-50)" />
      {/* eyes */}
      {mood === 'happy' ? (
        <>
          <circle cx="41" cy="48" r="3.2" fill="var(--n900)" />
          <circle cx="55" cy="48" r="3.2" fill="var(--n900)" />
        </>
      ) : (
        <>
          <path d="M37 49 q4 -4 8 0" fill="none" stroke="var(--n900)" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M51 49 q4 -4 8 0" fill="none" stroke="var(--n900)" strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {/* nose + mouth */}
      <path d="M46.5 56 h5 l-2.5 3.4 Z" fill="var(--accent-600)" />
      <path d="M48 59.4 q-4 5 -8 2.2 M48 59.4 q4 5 8 2.2" fill="none" stroke="var(--n900)" strokeWidth="2" strokeLinecap="round" />
      {/* whiskers */}
      <path d="M31 55 h8 M31 60 h8 M65 55 h-8 M65 60 h-8" stroke="var(--n700)" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
      {/* bench smile accent */}
      <path d="M40 70 h16" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
