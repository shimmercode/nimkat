'use client';
/* ماسکات شناور پایین صفحه — مأموریت ۲۷ (بازیابی تجربهٔ کامل نیمکت به انتخاب مالک).
   - همان ماسکات SVG داخلی تاریخی (نه ایموجی سیستم‌عامل).
   - تزئینی و بی‌مزاحمت: aria-hidden، pointer-events:none، فقط transform (بدون layout thrash)؛
     در موبایل بالای BottomNav می‌نشیند و با prefers-reduced-motion ثابت می‌ماند.
   - در صفحات Builder/ادمین‌های عمودی نمایش داده نمی‌شود (تداخل با canvas). */
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Mascot from './Mascot.jsx';

export default function MascotFloat() {
  const pathname = usePathname() || '/';
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setHidden(false));
    return () => cancelAnimationFrame(raf);
  }, []);
  if (
    pathname.startsWith('/editor') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/payment/')
  ) return null;
  return (
    <div className={`nk-mascot-float ${hidden ? 'is-loading' : ''}`} aria-hidden="true">
      <Mascot size={72} label="" />
    </div>
  );
}
