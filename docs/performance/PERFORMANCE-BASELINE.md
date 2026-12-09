# PERFORMANCE-BASELINE.md — مانیاز عملکرد پیش از بهینه‌سازی (m35)

> تاریخ: ۲۰۲۶-۱۲-۰۹ · شاخه `arena/a0252607-nimkat` · کامیت پایه `e2467c2` (tree تمیز پیش از هر تغییر)
> **تمام اعداد زیر دادهٔ آزمایشگاهی (Lab) از محیط محلی sandbox هستند — دادهٔ میدانی (Field Data) در دسترس نیست.**

## ۱) شرایط اندازه‌گیری (Method)

| آیتم | مقدار |
|---|---|
| ابزار | هارنس اختصاصی `perf/measure.mjs` (Playwright/Chromium153, CDP متریک‌ها) |
| سرور | `next start` production (:5173) + backend Node (:8002) — هر دو محلی |
| داده | seed آزمایشی محلی (بدون دادهٔ واقعی کاربر) |
| مسیرها | ۱۴ مسیر: home, search, student-profile, teacher, booking-calendar, classes, class, blog, league, student-chat, chat, student-panel, teacher-panel, admin-analytics |
| ویوپورت | desktop1440×1000 · mobile390×844 · tablet-768 · tablet-1024 |
| حالت‌ها | cold (clear+disable cache) × warm (بلافاصله مجدد) + slow3G (home/search فقط) |
| تعداد اجرا | **۱۲۰ اجرا** (`perf/m35-baseline.json`) + ۸ اجرا slow3G |
| ورود | OTP با devCode محلی؛ کوکی ادمین `09120000000` برای مسیر ادمین؛ پرومودال با addInitScript پیش از goto |
| INP | **جایگزین آزمایشگاهی:** TBT (Total Blocking Time) از CDP + پروکسی keystroke (توضیح در CORE-WEB-VITALS) |

## ۲) CWV پایه (desktop-cold،۱۴ مسیر)

| مسیر | LCP (ms) | FCP (ms) | TTFB (ms) | TBT (ms) | CLS | بایت سرد | درخواست |
|---|---:|---:|---:|---:|---:|---:|---:|
| home | 344 | 172 | 16 | 0 | **0** | **840,980** | 70 |
| search | 228 | 228 | 8 | 0 | 0 | 543,646 | 59 |
| student-profile | 448 | 100 | 13 | 0 | 0.0196 | 623,937 | 60 |
| teacher | 300 | 92 | 11 | 0 | 0 | 550,400 | 56 |
| booking-calendar | 424 | 88 | 11 | 0 | 0.0196 | 614,537 | 57 |
| classes | 256 | 248 | 11 | 0 | 0 | 543,667 | 55 |
| class | 232 | 152 | 8 | 0 | 0 | 531,194 | 55 |
| blog | 272 | 272 | 8 | 0 | 0 | 557,080 | 57 |
| league | 448 | 92 | 11 | 0.047 | **0.0662** | 620,614 | 63 |
| student-chat | 408 | 92 | 9 | 0 | **0.0506** | 615,503 | 62 |
| chat | 340 | 96 | 12 | 0 | 0 | 619,025 | 61 |
| student-panel | 500 | 96 | 12 | 0 | **0.0209** | 615,625 | 62 |
| teacher-panel | 296 | 92 | 10 | 0 | 0.0185 | 600,737 | 60 |
| admin-analytics | 248 | 96 | 37 | 0 | 0 | 421,849 | 27 |

- warm: بایت ۸.۶–۲۸KB (فقط document+APIهای نشست) · LCP ۱۰۴–۲۷۲ms.
- **بدون خطای Console/Network و بدون درخواست تکراری API در هیچ اجرا.**

## ۳) CLS پایه (بدون تغییر — نقاط شکست)

| مسیر/ویوپورت | cold | warm |
|---|---:|---:|
| **league @768** | **0.2587** ❌ | **0.1197** ❌ |
| **student-chat @768** | **0.1584** ❌ | **0.1584** ❌ |
| student-chat @mobile | 0.0850 ⚠ | 0.0850 ⚠ |
| student-panel @768 | 0.0770 ⚠ | 0.0770 ⚠ |
| league @desktop | 0.0662 ⚠ | 0.0662 ⚠ |
| booking/student-profile @desktop | 0.0196 | 0.0196 |
| بقیه مسیرها | ≈0 | ≈0 |

**۴ اجرا >0.1 (شکست CWV)، میانگین کل CLS=0.0179، بدترین=0.2587.**

## ۴) شاخص‌های کلان پایه

| شاقدار | مقدار |
|---|---|
| میانه LCP (همه اجراها، بدون slow3G) | **240ms** (p95=424، بدترین=500) |
| میانگین TTFB | 11.9ms |
| میانگین TBT | 1.4ms |
| میانگین بایت/اجرا | 287,036B |
| میانگین درخواست/اجرا | 53.3 |

## ۵) slow3G (شبیه‌سازی CDP، خانه/جست‌وجو ×۴ ویوپورت)

| مسیر | LCP | load تا پایداری |
|---|---|---|
| home (هر۴ ویوپورت) | **null (N/A — ثبت نشد)** | **15,186–15,605ms** |
| search | 2452–2484ms (مرز 2.5s) | 11,730–11,928ms |

## ۶) زمان APIهای عمومی (desktop-cold)

auth/me 4–11ms · classes 5ms · blog 66ms · panel/overview 16ms · club/sessions 56–78ms · teachers/distribution 41ms · search/suggestions 109ms.

## ۷) ترکیب بایت و چانک‌ها (home-scold)

- JS 354,991 · img 258,241 · font 160,088 · preload 44,174 · other 19,372 · api 4,114.
- چانک‌های اصلی: `9104`=256KB (کد اپ) · `3794`=240KB (Next internals+framer) · `4bd1b696`=200KB (react-dom) · framework=216KB · main=136KB · `553`=132KB (motion).

## ۸) محدودیت‌های این baseline

1. **Field Data: در دسترس نیست** (بدون CrUX/UMD؛ هیچ عددی دادهٔ واقعی کاربر نیست).
2. سخت‌افزار: ۲ vCPU / 3.9GB — اعداد قابل مقایسه با Render نیست.
3. INP واقعی مرورگر اندازه‌گیری نشده (TBT جایگزین آزمایشگاهی).
4. LCP در چند اجرا warm/slow3G ثبت نشد (null) → آن سلول‌ها N/A هستند.
