# NGL-07 — گزارش جداگانهٔ ریسپانسیو (موبایل / تبلت / دسکتاپ)

تاریخ: ۲۰۲۶-۱۲-۱۸ · اجرا: `e2e-ngl07-responsive.mjs` روی iso `:5181` با Chromium واقعی
ابعاد: موبایل `390×844` (dsf=2) · تبلت `768×1024` (dsf=2) · دسکتاپ `1440×900`
سطح‌های تست‌شده: لابی (`/league`)، سالن بازی (`/league/games`)، جزئیات بازی (`/league/games/math`)، رتبه‌بندی، مأموریت‌ها، پروفایل بازیکن، دوئل (`/league/duel`) و صفحهٔ بازی واقعی (`/league/play/...`).

## معیارها

1. بدون اسکرول افقی: `max(documentElement.scrollWidth, body.scrollWidth) <= viewport + 2`.
2. محتوای خوانا: `innerText` هر صفحه بالای آستانه (بدون صفحهٔ خالی/خراب).
3. صفر خطای کنسول (بدون `pageerror` و بدون خطای application) در هر viewport.
4. بازبینی بصری نمونه‌ها (خوانایی فونت/ارقام فارسی، چیدمان، انیمیشن‌های ورود).

## نتیجه — `RESPONSIVE AUDIT PASS`

| viewport | سطح‌ها | اسکرول افقی | خوانایی | خطای کنسول |
|---|---|---|---|---|
| موبایل 390px | ۷ صفحه + بازی | همگی `scrollWidth=390` — **PASS** | همگی متن کامل — PASS | **۰** — PASS |
| تبلت 768px | ۷ صفحه + بازی | همگی `scrollWidth=768` — **PASS** | همگی متن کامل — PASS | **۰** — PASS |
| دسکتاپ 1440px | ۷ صفحه + بازی | همگی `scrollWidth=1440` — **PASS** | همگی متن کامل — PASS | **۰** — PASS |

نکات مشاهده‌شده (بدون خرابی):

- عنصر تزئینی `.lg-orb` در همهٔ عرض‌ها تا بیرون viewport امتداد دارد ولی داخل ظرف `overflow` خود کلیپ می‌شود و **هیچ اسکرول افقی ایجاد نمی‌کند** (با اندازه‌گیری scrollWidth تأیید شد).
- ویجت پشتیبانی سراسری M43 (دکمهٔ headset) در موبایل روی برخی کارت‌ها (مثلاً نفر دوم سکوی رتبه‌بندی) می‌افتد؛ محتوا با اسکرول در دسترس است و این chrome متعلق به M43 است (تغییر آن در این مرحله ممنوع بود) — در فهرست مشکلات باقی‌مانده با اولویت «پایین» ثبت شد.
- نوار پایین (`lg-bottomnav`) فقط زیر 768px نمایش دارد و روی دسکتاپ جای خود را به تب‌های بالا می‌دهد (طبق `@media min-width:768px`).
- FAB بازی سریع (`.lg-fab`) روی دسکتاپ مخفی است.
- در اسکرین‌شات‌های `fullPage`، عناصر fixed (نوار پایین، FABها) در جایگاه viewport خود ثبت می‌شوند؛ این پدیدهٔ عکس تمام‌صفحه است و هم‌پوشانی دائمی محسوب نمی‌شود.

## تصاویر واقعی (`docs/game-league/screenshots/`)

| فایل | سطح |
|---|---|
| `ngl07-lobby-mobile.png` / `ngl07-lobby-tablet.png` / `ngl07-lobby-desktop.png` | لابی |
| `ngl07-games-mobile.png` / `ngl07-games-tablet.png` | سالن بازی (۱۰ کارت + دسته‌بندی) |
| `ngl07-leaderboard-mobile.png` / `ngl07-leaderboard-tablet.png` / `ngl07-leaderboard-desktop.png` | رتبه‌بندی فصل (سکو + جدول) |
| `ngl07-missions-mobile.png` / `ngl07-missions-tablet.png` | مأموریت‌ها و پیشرفت زنده |
| `ngl07-profile-mobile.png` / `ngl07-profile-tablet.png` | پروفایل و تاریخچه |
| `ngl07-duel-mobile.png` / `ngl07-duel-tablet.png` | دوئل |
| `ngl07-play-mobile.png` / `ngl07-play-desktop.png` | صفحهٔ بازی واقعی (ریاضی، گیت حداقل، HUD) |
| `ngl07-missions-claim-mobile.png` | لحظهٔ دریافت پاداش مأموریت |
| `ngl07-admin-desktop.png` / `ngl07-admin-mobile.png` | داشبورد ادمین (در گزارش اصلی) |

بازبینی بصری نمونه‌ها: فونت و ارقام فارسی بدون tofu، کارت‌ها و پاداش‌ها خوانا، تب‌ها و نوار پایین راست‌چین سالم، چیدمان سکو در هر سه عرض مرتب است.

## نتیجه

**RESPONSIVE AUDIT PASS** — هیچ اسکرول افقی، هیچ محتوای ناخوانا و هیچ خطای کنسولی در هیچ‌یک از سه viewport وجود ندارد.
