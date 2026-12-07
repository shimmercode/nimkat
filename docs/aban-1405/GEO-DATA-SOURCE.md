# مأموریت ۳۰ — منشأ و مجوز دادهٔ جغرافیایی نقشهٔ ایران

تاریخ اجرا: ۱۴۰۵/۰۹/۱۶ (۲۰۲۶-۱۲-۰۶) — شاخهٔ `arena/a0252607-nimkat`، commit `9a36d75`

## ۱. مرز ۳۱ استان ایران

| مورد | مقدار |
|---|---|
| منبع | Natural Earth — dataset `ne_10m_admin_1_states_provinces` (سطح ۱ تفکیک اداری؛ scale 1:10m) |
| میزبان | `github.com/nvkelso/natural-earth-vector` (mirror رسمی Natural Earth) |
| پین نسخه | blob sha `4a8438f98ac7dfec7dc1739b1eaf91398ad33f22` (محتوامحور = پین نسخهٔ بازتولیدپذیر) |
| مجوز | **Public Domain** — https://www.naturalearthdata.com/about/terms-of-use/ («no restrictions … may be used freely») |
| فرایند | TopoJSON + ساده‌سازی توپولوژی‌محور (`presimplify`/`simplify` با minimumArea=2e-5) → مرز مشترک = arc مشترک؛ صفر شکاف/هم‌پوشانی ساختاری و صفر خود-تقاطع (turf `kinks` = 0) |
| جمع مساحت خروجی | ۱٬۶۲۳ هزار km² (ایران مستند ۱٬۶۴۸ هزار — خطای < ۲٪) |
| مولد | `frontend/scripts/build-iran-geo.mjs` (اجرای مجدد با `node scripts/build-iran-geo.mjs`) |
| خروجی ران‌تایم | `frontend/src/data/iran-provinces.json` (۱۰۱KB) + فیکسچر تست `frontend/tests/fixtures/iran-provinces-src.geojson` |

## ۲. مختصات شهرها (گازتیر)

| مورد | مقدار |
|---|---|
| منبع | Natural Earth `ne_10m_populated_places_simple` — blob sha `4da9c6b27b5cd41d7c930ea9cd0c1f84548b65fb` — Public Domain |
| دامنه | ۶۳ شهر ایران شامل هر ۳۱ مرکز استان + شهرهای اصلی دارای استاد بالقوه |
| اصلاح مستند | «کرج» در NE با استان قدیمی «Tehran» ثبت شده → به البرز (IR-32) تخصیص داده شد |
| نکتهٔ حریم خصوصی | مختصات = موقعیت عمومی و مستند شهر؛ هرگز موقعیت فردی استاد |

## ۳. شناسهٔ ثابت استان‌ها (IR-01 … IR-32)

منابع ISO منتشرشده با هم ناهماهنگ‌اند (برای نمونه: NE البرز را «IR-07» دوبار داده؛ iso3166-2-db البرز=IR-44؛ جداول ویکی فارسی شماره‌گذاری متفاوت قدیمی). تصمیم ثبت‌شدهٔ نیمکت:

- **اجماع NE + iso3166-2-db برای ۳۰ استان** (کدهای ۰۱ تا ۳۱ بدون ۰۹)
- **البرز = IR-32** (اولین کد آزاد؛ استان ایجادشدهٔ ۱۳۸۹)
- جدول مرجع: `PROVINCE_TABLE` در `frontend/scripts/build-iran-geo.mjs` + `PROVINCES` در `backend/src/modules/geo/iran-geo.js` — یکتایی و سازگاری با تست کنترل می‌شود (unit 8/8 + backend 6/6).
- اتصال آماری همیشه با **شناسهٔ ثابت** انجام می‌شود؛ هیچ اتصالی بر اساس نام نمایشی نیست.

## ۴. دادهٔ ردشده

- `sajaddp/list-of-cities-in-Iran` (★703) — تقسیمات کشوری دقیق فارسی تا ۱۴۰۴ اما مجوز **GPL-3.0**؛ برای پرهیز از آلودگی copyleft فقط برای راستی‌آزمایی متقاطع بررسی شد و هیچ داده‌ای از آن embed نشد.
- طراحی دستی/حدسی شکل استان‌ها — ممنوع به‌مأموریت؛ صورت نگرفت.

## ۵. راستی‌آزمایی بصری

اسکرین‌شات نسخهٔ در حال اجرا (`docs/aban-1405/m30-map-final.png` و `-selected.png`) با نقشهٔ مرجع Natural Earth/OpenStreetMap تطبیق داده شد: خلیج فارس، تنگهٔ هرمز و جزایر، خط ساحل مکران، خزر و شکل جزیره‌ای استان‌ها همگی مطابق مرجع.
