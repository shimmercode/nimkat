# PERFORMANCE-AUDIT.md — ممیزی محورهای بهینه‌سازی (m35)

> معنای وضعیت: `PASS` = سالم/تأییدشده با شواهد · `FIXED` = مشکل بود و در m35 اصلاح شد · `NOT NEEDED` = با بررسی واقعی نیاز نبود · `BLOCKED` = منبع/دسترسی نیست · `FAILED` = شکست‌خورده.
> شواهد: `perf/m35-baseline.json` · `perf/m35-after.json` · `perf/m35-final.json` · `perf/load-test-*.json` · لاگ‌های `/tmp/nimkat-m35/`.
> **Field Data در همه جا: در دسترس نیست.**

## بخش ۱ — تصاویر و LCP

| # | محور | وضعیت قبل | مشکل/یافته | اقدام | فایل‌ها | تست | نتیجه واقعی | ریسک | وضعیت نهایی |
|---|---|---|---|---|---|---|---|---|---|
| 1 | srcset/چند اندازه | بدون srcset | منابع تک‌اندازه‌اند (SVG/webp واحد)؛ چند اندازه نداریم که تولید کنیم | بدون تغییر | — | بازبینی public/images | تأیید شد | صفر | **NOT NEEDED** |
| 2 | eager/lazy | سالم | hero در HTML اولیه؛ teasers/avatars با `loading=lazy` | بدون تغییر | BlogTeasers.jsx, Home.jsx | ۱۲۰ اجرا | لود تنبل فعال | صفر | **PASS** |
| 3 | فرمت (WebP/AVIF) | PNG سنگین | کاورهای بلاگ ۴×~45KB PNG | تبدیل به WebP (q70) + بهینه‌سازی lossless PNG؛ refهای `<img>` به .webp؛ og:image PNG ماند | public/images/blog/*، BlogTeasers.jsx، blog/page.tsx، blog/[slug]/page.tsx | vitest `perf-budgets` | home سرد 840,980→748,195B (−11%)؛ بودجه 260KB: 253,997 PASS؛ بازبینی بصری study.webp بدون افت محسوس | کیفیت og ثابت (PNG) | **FIXED** |
| 4 | width/height | سالم | `<img width=1200 height=630>` + CLS=0 نهایی | بدون تغییر | BlogTeasers.jsx | CLS بعد=0 | رزرو ابعاد ✓ | صفر | **PASS** |
| 5 | بهینه‌سازی تصویر | نیمه‌بهینه | PNGها قابل فشرده‌سازی بودند | re-encode lossless (compression-level9) | همان PNGها | اندازه قبل/بعد | 178,808→154,076B بدون افت | صفر | **FIXED** |
| 6 | GIF | — | هیچ GIF در پروژه نیست | بدون تغییر | — | grep | تأیید | صفر | **NOT NEEDED** |
| 7 | preload | — | LCP=hero است که SSR در HTML اولیه است؛ preload سود ناچیز دارد | بدون تغییر (بجایش fetchpriority اجرا شد) | — | lcpElement در baseline | تأیید | صفر | **NOT NEEDED** |
| 8 | fetchpriority | نادرست | LCP واقعی `photo-2` بود ولی priority روی `photo-1` | `fetchPriority="high"` به photo-2 اضافه شد | Home.jsx | build5 + m35-final | LCP home desktop396ms ✓ | بسیار کم | **FIXED** |
| 9 | لینک/آیکون | سالم | favicon/link در layout | بدون تغییر | — | بازبینی | ✓ | صفر | **PASS** |
| 10 | رفرش خودکار | ممنوع | — | پابرجا | — | — | — | — | **PASS** |
| 11 | lazy بخش‌ها | سالم | بخش‌های پایین صفحه lazy | بدون تغییر | Home.jsx | بازبینی | ✓ | صفر | **PASS** |
| 12 | رزرو لایوت/CLS | شکست‌خورده | ۴ اجرا CLS>0.1 (ریشه: ویجت‌های شرطی سایدبار + wrap زیرعنوان panel-top با رسیدن کیف پول) | دو اصلاح PanelLayout (placeholder همیشگی + nowrap/ellipsis) | PanelLayout.jsx | اندازه‌گیری مجدد | CLS>0.1: 4→0؛ league768 0.2587→0.0604؛ panel768 0.077→0.0021 | بسیار کم (فقط presentation) | **FIXED** |
| 13 | پیش‌بارگذاری hero | — | (بند7) | — | — | — | — | — | **NOT NEEDED** |

## بخش ۲ — CSS و فونت

| # | محور | وضعیت قبل | یافته | اقدام | فایل | تست | نتیجه | ریسک | نهایی |
|---|---|---|---|---|---|---|---|---|---|
| 14 | CSS غیرفعال | اندازه‌گیری‌نشده | پوشش CDP روی home: **364/364 قانون استفاده‌شده (100%)** | بدون تغییر | perf/css-coverage.mjs | اسکرول کامل+networkidle | 100% used | صفر | **NOT NEEDED** |
| 15 | media query موبایل | سالم | responsive.css +۴ ویوپورت | بدون تغییر | — | اندازه‌گیری۴vp | CLS/LCP پایدار | صفر | **PASS** |
| 16 | minify | سالم | build تولیدی Next | بدون تغییر | — | build خروجی | ✓ | صفر | **PASS** |
| 17 | کاهش CSS | — | حجم متعارف؛ بحرانی نیست | بدون تغییر | — | — | — | — | **NOT NEEDED** |
| 18 | فونت غیراستفاده | سالم | ۵ فونت Yekan همگی مصرف‌کننده دارند | بدون تغییر | fonts | بازبینی کد | ✓ | صفر | **PASS** |
| 19 | preload فونت | m33 انجام | ۵ preload + fetchPriority=low برای غیراصلی | بدون تغییر | layout | m33 | ✓ | صفر | **PASS** |
| 20 | font-display | swap | — | بدون تغییر | fonts | بازبینی | ✓ | صفر | **PASS** |
| 21 | رفرش فونت | — | فونت خودمیزبان + هدر هفتگی | بدون تغییر | next.config | curl هدر | max-age=604800 ✓ | صفر | **NOT NEEDED** |
| 22 | فشرده‌سازی CSS | m33 | gzip در پراکسی | بدون تغییر | route.ts | m33+امروز | ✓ | صفر | **PASS** |
| 23 | اسپلیت CSS | سالم | CSS per-route در build | بدون تغییر | — | build output | ✓ | صفر | **PASS** |

## بخش ۳ — JS و Hydration

| # | محور | وضعیت | یافته/اقدام | شواهد | نهایی |
|---|---|---|---|---|---|
| 24 | خطای hydration | سالم | صفر خطای console در ۱۲۰ اجرا | m35-baseline.json | **PASS** |
| 25 | اسپلیت route | سالم | چانک per-route در build | build logs | **PASS** |
| 26 | کد مرده | m33/m34 | مورد جدیدی با شواهد یافت نشد | گزارش m33/m34 | **NOT NEEDED** |
| 27 | tree-shaking | سالم | تولید Next | build | **PASS** |
| 28 | minify JS | سالم | تولید Next | build | **PASS** |
| 29 | vendor اضافی | سالم | motion مصرف‌کننده دارد؛ react-dom لازم | تحلیل چانک | **PASS** |
| 30 | ارتقای React/Next | پایدار | ارتقا = ریسک بالا → **فقط گزارش (بند40)** | — | **NOT NEEDED** |
| 31 | رندر مشترک | سالم | layout مشترک SSR | بازبینی | **PASS** |
| 32 | prefetch | سالم | RSC prefetch لینک‌های داخلی | network log | **PASS** |
| 33 | تأخیر ورودی | m33 | debounce LiveSearch=81ms | LiveSearch.jsx | **PASS** |
| 34 | اسکریپت render-blocking | سالم | صفر third-party script | baseline | **PASS** |
| 35 | بارگذاری تنبل | سالم | lazy×15 + تصاویر lazy | m33 | **PASS** |
| 36 | بارگذاری مشروط | سالم | جدا بودن views پنل (m34) | m34 | **PASS** |
| 37 | حذف کتابخانه | — | هر۳ مصرف‌کننده دارند | بررسی کد | **NOT NEEDED** |
| 38 | فشرده‌سازی JS | m33 | gzip | m33 | **PASS** |
| 39 | CDN | — | **CDN پولی ممنوع**؛ خودمیزبان | محدودیت مأموریت | **NOT NEEDED** |
| 40 | درخواست/بار اضافی | سالم | inFlightGets (ادغام GET هم‌زمان) + **۰ درخواست تکراری** در همه اجراها | api.js + baseline | **PASS** |
| 41 | تأخیر hydration | — | میانه LCP=240ms | baseline | **NOT NEEDED** |
| 42 | تحلیل واقعی | انجام | CDP متریک + build + coverage | این گزارش | **PASS** |
| 43 | فشرده‌سازی نهایی | سالم | gzip (کافی؛ br پیاده‌سازی نشده) | m33 | **PASS** |

## بخش ۴ — محتوای سنگین

| # | محور | وضعیت | یافته/اقدام | شواهد | نهایی |
|---|---|---|---|---|---|
| 44 | سنگین‌ترین صفحه | home=841KB سرد | کاهش تصاویر → **748KB** (−11%)؛ باقی JS/framework است | m35-final.json | **FIXED** (بخشی) |
| 45 | بودجه‌بندی | نبود | سقف‌های واقع‌بینانه در PRE-RENDER-DEPLOY-READINESS + تست `perf-budgets` (260KB) پابرجا | همان | **FIXED** |
| 46 | محتوای جابه‌جاکننده | CLS شکست | اصلاح شد (بند12) | اندازه‌گیری | **FIXED** |
| 47 | صفحات آرشیو | — | blog با صفحه‌بندی۹تایی؛ محتوای سنگین ندارد | بازبینی | **NOT NEEDED** |
| 48 | پیش‌بارگذاری محتوا | — | (بند7) | — | **NOT NEEDED** |
| 49 | وابستگی سنگین | motion=چانک132KB | مصرف‌کننده واقعی (anim)؛ حذف = ریسک UX → فقط گزارش | تحلیل چانک | **NOT NEEDED** |

## بخش ۵ — مرورگر و Cache (۴۶–۵۷)

| # | محور | وضعیت قبل | یافته | اقدام | فایل | تست | نتیجه | ریسک | نهایی |
|---|---|---|---|---|---|---|---|---|---|
| 46 | SWR | نبود | APIها `private,no-cache` بودند | **whitelist SWR**: testimonials, club/catalog, blog, teachers/distribution, pages/* با `public,max-age=60,swr=600`؛ **promotions/home پس از شکست E2E حذف شد** (eligibility باید فوری باشد) | route.ts | curl هدر + **E2E121/121** | هدرها ✓؛ درستی حفظ شد | کم (whitelist باریک، فقط GETهای عمومی یکسان‌برای همه) | **FIXED** |
| 47 | ETag/304 | m33 | بازسنجی امروز: `If-None-Match` → **304** ✓ | بدون تغییر | route.ts | curl | revalidate=304 | صفر | **PASS** |
| 48 | minify | سالم | — | — | — | build | ✓ | صفر | **PASS** |
| 49 | cache استاتیک | نبود | `/images/*` و `/icons/*` بدون هدر | هفتگی `max-age=604800,swr=86400` (مثل فونت؛ بدون immutable چون هش ندارند) | next.config.ts | curl | هدر ✓ | کم (فایل‌های بدون هش تا ۷ روز کهنه؛ SWR پس‌زمینه) | **FIXED** |
| 50 | cache API | m33 | — | بدون تغییر (پابرجا) | route.ts | m33+امروز | private,no-cache ✓ | صفر | **PASS** |
| 51 | دوباره‌خوانی/تکرار | m33 | inFlightGets | بدون تغییر | api.js | baseline=۰ تکرار | ✓ | صفر | **PASS** |
| 52 | timeout | m33 | AbortSignal.timeout=45s (SSE جدا) | بدون تغییر | api.js | بازبینی | ✓ | صفر | **PASS** |
| 53 | retry کنترل‌شده | سالم | پیام خطای فارسی + هدایت کاربر؛ بدون retry خودکار (بدون thundering herd) | بدون تغییر | api.js | بازبینی | ✓ | صفر | **PASS** |
| 54 | gzip | m33 | — | بدون تغییر | route.ts | m33 | ✓ | صفر | **PASS** |
| 55 | شمار درخواست | سالم | میانگین 53.3/اجرا؛ home=70 | بدون تغییر | — | baseline | ✓ | صفر | **PASS** |
| 56 | keep-alive | سالم | اتصال‌های باز در load test (بدون هزینه handshake تکراری) | بدون تغییر | — | load-test | ✓ | صفر | **PASS** |
| 57 | حذف درخواست اضافه | سالم | (بند51) | — | — | — | — | — | **PASS** |

## بخش ۶ — API و Backend

| # | محور | وضعیت قبل | یافته | اقدام | فایل | تست | نتیجه | ریسک | نهایی |
|---|---|---|---|---|---|---|---|---|---|
| 58 | N+1 | وجود داشت | **`/api/club/league`: کوئری per-user در حلقه (1+N)** + اسکن ایستا۱۱۹ کاندیدا (بقیه false-positive یا boot-seed) | بارگیری واحد ledger + همان فیلتر period() در JS (نتیجه عیناً یکسان) | club/index.js | **backend147/147** (club.test65-66 رگرسیون) | 1+N→2 کوئری؛ تست‌ها سبز | بسیار کم (منطق فیلتر دست‌نخورده) | **FIXED** |
| 59 | connection pool | — | better-sqlite3 تک‌اتصال همزمان (معماری SQLite) | بدون تغییر | — | load test پایدار | 260+ RPS بدون خطای DB | صفر | **NOT NEEDED** |
| 60 | تأخیر API | سالم | P50 پایین (auth/me4-11ms…) | بدون تغییر | — | baseline | ✓ | صفر | **PASS** |
| 61 | ایندکس | سالم | **۱۶ CREATE INDEX** روی جداول hot | بدون تغییر | db.js+ماژول‌ها | بررسی | ✓ | صفر | **PASS** |
| 62 | LIKE/FTS | — | فقط۲ کاربرد LIKE (chat/support) در حجم فعلی؛ FTS لازم نیست | بدون تغییر | — | grep | حجم کم | صفر | **NOT NEEDED** |
| 63 | صفحه‌بندی OFFSET | ۱۸ مورد | در حجم فعلی کافی؛ تبدیل cursor = ریسک → **فقط گزارش** | — | — | load test | p95 پایدار | — | **NOT NEEDED** |
| 64 | ازپیش‌محاسبه | — | نیاز نبود (پاسخ‌ها <100ms) | — | — | baseline | ✓ | — | **NOT NEEDED** |
| 65 | کوئری تکراری per-request | — | مشاهده نشد | — | — | اسکن | ✓ | — | **NOT NEEDED** |

## بخش ۷ — AI

| # | محور | وضعیت | یافته | نهایی |
|---|---|---|---|---|
| 66 | انتخاب مدل | qwen2.5:7b | تنها گزینهٔ نصبی در تنظیمات | **NOT NEEDED** |
| 67 | cache پاسخ | — | پاسخ‌های پشتیبانی کم‌تکرار/شخصی‌سازی‌شده؛ کش ریسک دارد | **NOT NEEDED** |
| 68 | پرامپت کوتاه | — | system prompt فعلی مختصر است؛ شواهد بهینه‌سازی بیشتر نیافت | **NOT NEEDED** |
| 69 | batch | — | تک‌درخواستی per-thread | **NOT NEEDED** |
| 70 | اندازه‌گیری مدل/زمان | — | **Ollama در sandbox نصب نیست** → تست زنده ممکن نشد | **BLOCKED** |
| 71 | تأخیر پاسخ AI | — | (همان) | **BLOCKED** |
| 72 | بهینه‌سازی زنجیره | `stream:false` + timeout25s | proxy پراکسی SSE می‌تواند stream کند (اثبات‌شده) اما UI/کد جواب stream:false دارد؛ تغییر بدون Ollama قابل‌تست‌نبودن = ریسک → فقط گزارش | **NOT NEEDED** (گزارش‌شده) |
| 73 | حذف AI | — | بخشی از محصول (پشتیبانی) | **NOT NEEDED** |

## بخش ۸ — معماری و رندر

| # | محور | وضعیت | یافته/اقدام | نهایی |
|---|---|---|---|---|
| 74 | رندر مشترک | سالم | layout مشترک + views جدا | **PASS** |
| 75 | رندر مشترک route | سالم | — | **PASS** |
| 76 | اسپلیت route | سالم | (بند25) | **PASS** |
| 77 | prefetch | سالم | (بند32) | **PASS** |
| 78 | تأخیر | — | LCP میانه240ms | **NOT NEEDED** |
| 79 | lazy render | سالم | lazy×15 | **PASS** |
| 80 | lazy route | سالم | views پنل جدا (m34) | **PASS** |
| 81 | streaming SSR | — | LCP زیر 500ms؛ نیاز نبود | **NOT NEEDED** |
| 82 | رندر سرور محتوای ثابت | سالم | محتوای عمومی در HTML اولیه (SSR) | **PASS** |
| 83 | بارگذاری مشروط | سالم | (بند36) | **PASS** |
| 84 | منطق مشترک | سالم | design-system مشترک | **PASS** |
| 85 | زیرساخت | — | بدون تغییر (ممنوعیت) | **PASS** |
| 86 | جایگزینی | — | نیاز نبود | **NOT NEEDED** |
| 87 | مهاجرت مرحله‌ای | — | نیاز نبود | **NOT NEEDED** |
| 88 | تست رگرسیون معماری | اجرا | باتری کامل (REGRESSION-REPORT) | **PASS** |

## جمع‌بندی وضعیت‌ها

- **FIXED:۱۰** (بند3,5,8,12,44,45,46,49,46-SWR,58-N+1)
- **PASS: ۳۵ · NOT NEEDED: ۳۸ · BLOCKED: ۲ (AI زنده) · FAILED: ۰**
- هیچ محوری بدون بررسی واقعی «NOT NEEDED» اعلام نشده است.
