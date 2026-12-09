'use client';
import { Link } from '../routing/navigation';
import { IconUserPlus, IconCalendar, IconArrowLeft } from './icons.jsx';

/* بنرهای صفحهٔ اصلی (سند ۲۰ آبان B-A8): مقصد و CTA واقعی به صفحات محصول؛
   بدون دکمهٔ نمایشی. */
export default function HomeBanners() {
  return (
    <div className="nk-home-banners">
      <Link to="/login?mode=teacher" className="nk-home-banner nk-home-banner--teacher">
        <span className="nk-home-banner__icon" aria-hidden="true">
          <IconUserPlus size={26} />
        </span>
        <span className="nk-home-banner__body">
          <b>می‌خواهی استاد نیمکت باشی؟</b>
          <small>فرایند ۱۲ مرحله‌ای ثبت‌نام، پروفایل حرفه‌ای و درآمد شفاف — همین حالا شروع کن.</small>
        </span>
        <span className="nk-home-banner__cta">
          شروع ثبت‌نام استاد <IconArrowLeft size={16} />
        </span>
      </Link>
      <Link to="/classes" className="nk-home-banner nk-home-banner--reserve">
        <span className="nk-home-banner__icon" aria-hidden="true">
          <IconCalendar size={26} />
        </span>
        <span className="nk-home-banner__body">
          <b>اولین کلاست را همین امروز رزرو کن</b>
          <small>کلاس خصوصی، دوستانه و گروهی — با تقویم دقیق اساتید و لغو تا ۲۴ ساعت رایگان.</small>
        </span>
        <span className="nk-home-banner__cta">
          مشاهده و رزرو کلاس‌ها <IconArrowLeft size={16} />
        </span>
      </Link>
    </div>
  );
}
