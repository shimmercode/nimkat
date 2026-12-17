# M43 — Production Hardening · گزارش تحویل (شش مورد M42)

- **شاخه:** `arena/a0252607-nimkat` · **مبدأ:** `bfdeeb6` (M42) · **وضعیت:** هر شش مورد = **PASS** (اصلاح واقعی + تست رگرسیون).
- **قواعد رعایت‌شده:** حداقل تغییر · بدون قابلیت جدید خارج از شش مورد · بدون دست‌زدن به Render/دیتابیس واقعی/سرویس خارجی · حفظ رفتار مالی/مجوزها/سازگاری API · تفکیک کد vs تنظیمات سرور.

## جدول وضعیت شش مورد

| # | مورد (شناسه M42) | شدت | وضعیت M43 | شاهد |
|---|---|---|---|---|
| ۱ | غیرفعال‌سازی حساب از پنل ادمین (**B-42-05**) | P2 | **PASS** | `backend/src/modules/admin/users.js` (جدید) + مهاجرت `backend/src/db.js` (`disabled_at`/`disabled_by`/`disable_reason` در `users`) + ورودی UI `frontend/src/views/UsersAdmin.jsx` + مسیر `/admin/users` + آیتم منوی `PanelLayout.jsx` · تست: `backend/tests/m43-hardening.test.js` (رد نقش غیرمجاز 403 · غیرفعال‌سازی + audit · بلاک ورود جدید 401 `ACCOUNT_DISABLED` · ابطال نشست قبلی 401 · idempotency بدون رکورد تکراری) + E2E واقعی `frontend/tests/e2e/m43-admin-users.spec.ts` (PASSES: ورود ادمین → غیرفعال‌سازی → خروج → ورود مجددِ ردشده → متن صریح) |
| ۲ | تکمیل CSP (**B-41-02**) | P2 | **PASS** | `frontend/next.config.ts`: سیاست سراسری (پایین‌تر) + `frame-ancestors 'self' http://localhost:* http://127.0.0.1:* https://*.e2b.app` (رفع XFO ناسازگار با پیش‌نمایش embed). **اول Report-Only** با `CSP_REPORT_ONLY=1` در dev، سپس enforce در `isProd`. تست واقعی Header: `frontend/tests/csp-acceptance.mjs` → **enforce: 38 passed / 0 failed** (۱۸ مسیر + ورود OTP + پنل + admin/users؛ صفر violation) و **report-only: 20 passed / 0 failed**. علت `unsafe-inline`: استایل‌های inline سراسری و runtime‌های بدون nonce (بدون ابزار build تازه — محدوده مستند شد)؛ `unsafe-eval` فقط dev. |
| ۳ | نمایش زندهٔ ظرفیت (**B-42-01**) | P3 | **PASS** | `backend/src/server.js`: محاسبهٔ زنده از `capacity` پایه + `booking_seats` (همان مبنای سقف رزرو — بدون oversell جدید). تست `m43-hardening.test.js`: شارژ → callback → رزرو → `taken+1` → لغو/ریفاند → `taken` = پایه. رفتار سقف رزرو دست‌نخورده. |
| ۴ | حذف `walletBalance` از callback (**B-42-02**) | P3 | **PASS** | `backend/src/modules/payments/index.js`: پاسخ `paid` مهمان بدون `walletBalance`؛ محاسبات/idempotency/امضا دست‌نخورده. تست: پاسخ callback بدون کلید · پرداخت موفق و تکرار callback (idempotent) · غیرمجاز → 401. |
| ۵ | ترتیب auth در attendance/events (**B-41-01**) | P3 | **PASS** | `backend/src/modules/classroom/index.js`: (۱) HMAC نامعتبر/کلیدِ غیرتنظیم‌شده → **401** پیش از هرگونه افشا (قبلاً 503 با پیام وضعیت)، (۲) فقط امضای معتبر → 503 «سرویس فعال نشده»، (۳) اعتبارسنجی payload و پردازش در آخر. تست: بدون نشست 401 · غیرمجاز 401 · سرویس غیرفعالِ امضاشده 503 · payload نامعتبر 400 · وب‌هوک سالم 200 (در `m43-hardening.test.js`). |
| ۶ | بهبود لاگ و پیام خطا (**B-42-03** + **B-42-04**) | P3 | **PASS** | `backend/src/server.js`: شناسهٔ درخواست (`x-request-id` ورودی/خروجی) + فرمت `[api] id=… METHOD path → status code=… msg=…` برای همهٔ پاسخ‌ها؛ بدون payload/رمز/OTP/توکن/کلید/مبالغ؛ استثنای 503 سرویس‌های غیرفعال از stack. `backend/src/modules/education/materials.js`: پیام‌های جدا و صادق (نوع نامعتبر → **415** · خالی → **400** · بزرگ → **413** با متن درست — قبلاً همه با «خالی یا بزرگ» 413). پیام کاربر بدون stack (رفتار `fail` موجود حفظ شد). تست: الگوی لاگ بدون payload + موارد 415/400/413/503. |

## آزمون پذیرش نهایی

| آزمون | نتیجه |
|---|---|
| TypeScript (`tsc --noEmit`) | **0 خطا** ✓ |
| `next build` | **موفق** (۴۹ صفحه) ✓ |
| Backend (`npm test`) | **153/153** ✓ (۱۵۳ = ۱۴۷ M42 + ۶ m43-hardening) |
| Frontend (vitest) | **127/127** ✓ |
| **Playwright E2E — DB کاملاً تازه** (`NIMKAT_E2E_DB_PATH=/tmp/m43-data/nimkat.db` + قرارداد کامل زیر) | **121 passed / 1 failed** — شامل `m43-admin-users` (سبز) و `zz-bx-group` (سبز با DB تازه) |
| CSP enforce (پروایزر واقعی Header) | **38/0** ✓ |
| CSP report-only (فاز اول) | **20/0** ✓ |
| بررسی نشت لاگ | پاک — ۲۰۰ خط اخیر backend فقط `id/path/status/code/msg امن`؛ اسکن `devCode|nk_access=|Bearer|password` در لاگ/کد = صفر ✓ |
| پرداخت/callback (mock) | در E2E (final-qa B1/B2 سبز) + `m43-hardening` (بند۴) ✓ |
| ظرفیت و رزرو هم‌زمان | بند۳ تست + سفرهای رزرو E2E سبز ✓ |
| Concurrency harness M42 روی instance تازه (`:8005`، DB تازه) | **5/5 PASS** (CN-01..05: ۵۰ رزرو هم‌زمان ≤ ظرفیت · قفل نسخه · idempotency · OTP هم‌زمان · بارگذاری موازی، صفر 5xx) ✓ |

### شکست باقی‌ماندهٔ `final-qa-gate.spec.ts:108` — بازبینی اجباری M43

- **امضا یکسان با M42:** همان assertion (`final-qa-gate.spec.ts:171`، `expect(await days.count()).toBeGreaterThanOrEqual(5)`) روی تقویم رزرو چندجلسهٔ کلاس ۶؛ در این اجرا **Received: 2** (در M42: 3).
- **تفکیک از خطای محصول:** صفحهٔ تقویم **«تقویم آذر ۱۴۰۵»** را نشان می‌دهد و سلول‌های بدون جلسهٔ آزاد به‌درستی `disabled`‌اند (aria: «۱ آذر، بدون جلسهٔ آزاد»…) — ریشه همان **بازهٔ ماه فارسی + دادهٔ مصرف‌شدهٔ همان اجرا** است (B-40-01/B-41-03 ثبت‌شدهٔ M42: در آذر فقط ~۱-۳ روز آزاد کلاس ۶ می‌افتد؛ روزهای بعد پشت «ماه بعد» در دی‌اند). در همان اجرا: رزرو تک‌/چندجلسه‌ای از مسیر UI و API (final-qa B1/B2 + سفرها + bx-group) **سبز** بود ← محصول سالم است.
- **تصمیم:** شکست **تستی/داده‌ای، نه محصولی** — مطابق M42 پذیرفته‌شده؛ **بی‌دلیل سبز نشد** (تست خارج از scope M43 بود و دستکاری نشد).

### قرارداد E2E (مکانیزم‌های محیطی — تغییری در کد نیست)

اجرا فقط با این env معتبر است (بدون آن‌ها نتایج نامعتبرند):
`NIMKAT_E2E_DB_PATH=/tmp/m43-data/nimkat.db` (DB تازه) · `TRUST_PROXY=1` · `NIMKAT_OTP_IP_LIMIT=100000` · **trio کوکی: `COOKIE_SECURE=true COOKIE_SAME_SITE=none COOKIE_PARTITIONED=true`** · `CHROMIUM_EXECUTABLE_PATH` + `LD_LIBRARY_PATH` مرورگر.

**نکتهٔ ریشه‌یابی‌شده در M43:** مقدار `COOKIE_SAME_SITE=none` برای ورود داخل iframe پیش‌نمایش cross-site **حیاتی** است (با `lax`، Chromium جدید کوکی partitioned را در context سوم‌طرفه نمی‌پذیرد → `login-search:39` شکست می‌خورد؛ با `none` ذخیره و ورود موفق). `TRUST_PROXY=1` هم برای جلوگیری از 429 غلط روی `/api/contact` لازم است (ایپ‌ها پشت پروکسی). هر دو **تنظیم محیط/سروراند نه اصلاح کد**.

## جداسازی: کد vs تنظیمات سرور (Nginx)

**اصلاحات کد (این گزارش):** هر شش بند بالا (backend + `next.config.ts` headers).

**تنظیمات سرور (این‌ها «اصلاح کد» نیستند — به‌صورت مستند در `nginx-m43.conf.snippet`):**
1. **CSP لایهٔ Nginx:** اگر Nginx هدر `Content-Security-Policy` ست کند، هدر FE را **overwrite/strip نکند** (یا برعکس: فقط یک منبع تصمیم). پیش‌نویس snippet با حالت‌های enforce/report-only جدا.
2. **پروکسی/Trust:** `proxy_set_header X-Forwarded-*` + `TRUST_PROXY=1` در backend (بدون آن، rate-limit برای کلاینت‌های پشت Nginx اشتباه 429 می‌دهد — ریشه‌یابی‌شده در M43).
3. **HSTS/XFO استاندارد** (مطابق M42 S-05c — وظیفهٔ Nginx، ثبت‌شده ولی در scope M43 اعمال نشده چون به سرور واقعی نیاز دارد → **BLOCKED-محیطی** مانند M42).
4. **دامنهٔ embed پیش‌نمایش:** مبدأهای مجاز `frame-ancestors` در `next.config.ts` (`localhost`/`127.0.0.1`/`*.e2b.app`) — در production باید به دامنهٔ واقعی مدرس/پیش‌نمایش محدود شود (تغییر یک‌خطی، تصمیم مالک).

## قبل/بعد

| | قبل (M42) | بعد (M43) |
|---|---|---|
| commit | `bfdeeb6` | **`73090dc` (کد M43 — همان commit زیپ) → `3a9b83c` (HEADِ اسناد: گزارش/SHA/نتیجهٔ هم‌زمانی)** |
| درخت SHA-256 (M42) | `7c0f8229ce424c5ae8a39250b03d1e0d5699899fcf12801dc6a4ef106e525409` | — (معادل: ZIP تازه در پایین) |
| ZIP | `nimkat-release-bfdeeb6.zip` (M42) | **`dist/nimkat-release-73090dc.zip`** · 11,981,026 bytes · 1,136 فایل · `git archive` + prefix · **SHA-256: `843e54102e4d3894db7ebc63b8d086558af7bae0f865b115365dcc5506a127b4`** · `unzip -t` ✓ |
| E2E تازه | 120P/1F | **121P/1F** (همان final-qa:108 شناخته‌شده؛ +۱ تست m43 سبز) |
| backend | 147/147 | **153/153** |
| شش مورد M42 | OPEN | **۶× PASS** |

**ترتیب اعتبارسنجی:** کامیت `73090dc` → ساخت ZIP از همان درخت → هش‌شدهٔ بالا → (این جمله در کامیت دوم پس از ZIP اضافه شد؛ ZIP حاوی نسخهٔ گزارش بدون خط هش خودش است — چارهٔ ریاضی خودارجاعی).

## BLOCKED / خارج‌ازمخزن (بدون تغییر نسبت به M42)

Kavenegar (SMS واقعی) · Zarinpal merchantId · ClamAV · Skyroom · سرور Ubuntu/Nginx واقعی (HSTS/XFO واقعی، deploy) — همگی **بیرون از مخزن و ممنوعیت دست‌زدن به سرویس خارجی M43**؛ در M42 هم ثبت بودند و وضعیتشان را این milestone تغییر نمی‌دهد.
