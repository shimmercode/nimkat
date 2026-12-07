# FINAL-RELEASE-REPORT — تحویل نهایی نیمکت

> مأموریت: Final Release, ZIP Verification & Production Handover · تاریخ: ۷ آذر ۱۴۰۵ (2026-12-07)
> شاخهٔ `arena/a0252607-nimkat` · Commit مبنا بسته: **`46ae459`** · تصمیم نهایی: **READY WITH OWNER ACTIONS** (بخش ۱۰)

---

## ۱. تثبیت وضعیت Git

| بررسی | نتیجه |
|---|---|
| Branch | `arena/a0252607-nimkat` ✓ |
| HEAD شروع مأموریت | `c374478` == origin (tree clean) ✓ |
| گزارش‌های قبلی با کد | FINAL-DEBUG-AUDIT (READY WITH RESTRICTIONS) و FINAL-STRESS-AND-CHAOS-AUDIT (PASSED WITH RESTRICTIONS) در repo موجود؛ کامیت‌های `eff4be1…33aef32, 9f5be73` در تاریخچه ✓ |
| Commitهای این مأموریت | `27cf194` (docs production) → `.gitattributes export-ignore` → `46ae459` (pin next) → کامیت نهایی گزارش‌ها |
| نکته | آخرین commit گزارش‌شده (`c374478`) بدون فرض، تأیید و مبنای ممیزی شد؛ ZIP نهایی از `46ae459` ساخته شد نه از آن، چون دو کامیت بعدی اصلاحات همین مأموریت‌اند |

## ۲. ممیزی سرویس‌ها و وابستگی‌های خارجی (از سورس واقعی)

| سرویس | Adapter | نبود سرویس (fail-closed) | تنظیم توسط مالک | الزام برای نصب؟ |
|---|---|---|---|---|
| SMS/OTP — Kavenegar | واقعی (`verify/lookup.json`) | production: 503 SMS_UNAVAILABLE بدون devCode؛ خارج production: devCode برای staging | پنل admin → Integrations → `apiKey` + `template` | اختیاری برای نصب؛ الزامی برای GO-LIVE ورود |
| پرداخت — Zarinpal | واقعی (request/verify، timeout 10s، callback به `PUBLIC_SITE_URL`) | 503 صریح «هیچ مبلغی کسر نشد»؛ ledger بدون journal | پنل admin → `merchantId` + sandbox=false | اختیاری؛ الزامی برای فروش واقعی |
| ClamAV | واقعی (INSTREAM socket، timeout 10s، سقف 512KB) | 503 «فایل منتشر نشد» — هرگز بدون اسکن | `NIMKAT_CLAMD_HOST/PORT` + enabled در پنل | اختیاری؛ الزامی برای آپلود جزوه |
| Skyroom | واقعی (API + validation https-only + webhookSecret≥32) | 503 «سرویس کلاس هنوز فعال نشده» | پنل admin → `apiKey`,`domain`,`webhookSecret` | اختیاری |
| AI — Ollama | واقعی (اختیاری؛ پیش‌فرض `knowledge`) | fallback KB محلی صریح | `OLLAMA_URL` + پنل admin | اختیاری |
| ایمیل | **وجود ندارد** (هیچ کد SMTP) | — | — | — |
| Storage | دیسک محلی (بودجه 128MB editor + 512KB فایل) | — | — | — |
| Redis/CDN/مانیتورینگ خارجی | استفاده نمی‌شوند (صفر external در audit) | — | — | — |

هیچ Secret درخواست/ارسال نشده؛ فقط نام متغیرها و روش امن ثبت در `PRODUCTION-ENVIRONMENT.md` مستند است.

## ۳. ساخت ZIP و صحت‌سنجی

- `nimkat-final-delivery-1.0.0.zip` از **`46ae459`** با `git archive` + prefix — **SHA-256 کامل**: `60849eca14d0716d968c9e8e44a367d0192d506df699baf51a26872f2cf24194` · 6,855,520 bytes · **939 فایل** · `unzip -t` بدون خطا.
- غربالگری امنیتی: صفر `.env` واقعی، صفر DB/backup/secret، صفر node_modules/.next، صفر path-traversal؛ ۳ `.env.example` فقط با placeholder.
- **کشف و اصلاح حین ساخت:** پوشهٔ `releases/` (اسنپ‌شات کهنهٔ era v1.9.x با ۳۵۰ فایل) از archive مستثنی شد (`export-ignore`) — بدون حذف از تاریخچه.
- خروجی‌ها: `dist/SHA256SUMS.txt` (هش کامل) + `dist/RELEASE-MANIFEST.md` (این manifest با جدول ردیابی تست‌ها). فایل‌های dist طبق `.gitignore` خارج از گیت‌اند و محتوایشان در همین گزارش برای ردیابی commit شده است.
- ZIP قدیمی `nimkat-delivery-rc1.zip` (از `36f7ebc`) deprecated شد.

## ۴. نصب مستقل از ZIP (اجباری مأموریت) — **موفق**

محیط: `/tmp/final-release-install-v2` (کاملاً جدا از Workspace) — استخراج → `npm ci` هر دو → build → DB خالی → بوت 8010/5174 → تمام مراحل §۴ مأموریت.

| مرحله | نتیجه |
|---|---|
| استخراج + ساختار | ✓ 939 فایل |
| npm ci (بک/فرانت) | ✓ صفر vulnerability بک‌اند؛ better-sqlite3 کار می‌کند |
| build فرانت با env | ✓ 49/49 صفحات |
| DB خالی → بوت | ✓ **۱۰۴ جدول + ۱۰ کاربر seed، integrity ok** |
| Health/Readiness | ✓ health 200؛ readiness صادقانه (productionReady:false تا اتصال مالک) |
| Smoke (§۹) | ✓ همهٔ ۲۰ بند: health، ورود OTP واقعی جریان سه‌مرحله‌ای، خروج+قطع توکن، admin/user roles، 401/403/429، صفحات عمومی/خصوصی، آپلود (503 fail-closed بدون ClamAV)، backup/restore |
| production-mode OTP بدون SMS | ✓ **503 SMS_UNAVAILABLE**، بدون devCode (از خود ZIP) |
| Migration مجدد (restart) | ✓ idempotent — ۱۰۴ جدول/۱۰ کاربر بدون تغییر |
| Backup→Restore روی محیط ZIP | ✓ 80ms، 1,463,873B رمزنگاری‌شده → integrity ok، ۱۰۴ جدول + ۳۳ کاربر (شامل دادهٔ E2E) |
| **Playwright کامل روی نصب ZIP** | ✓ **101/101 PASS** (3.4m) روی DB تازهٔ نصب |
| عدم وابستگی به Workspace | ✓ صفر ارجاع `/home/user` در build/سورس، صفر FD به Workspace در هر دو پردازهٔ live |

**سه نقص واقعی که در جریان نصب کشف و اصلاح شد** (ارزش واقعی این مرحله):

1. **`.env` به‌طور خودکار load نمی‌شود** — `node src/server.js` خام آن را نمی‌خواند (فقط systemd EnvironmentFile). راهنما اصلاح شد (§۵: `set -a && . ./.env && set +a`) + هشدار اضافه شد.
2. **بیلد فرانت بدون env** → prerender بدون CMS → `/rss.xml` و `/sitemap.xml` شکست E2E (۲ تست). راهنما هشدار بیلد-با-env داشت؛ اکنون با اثبات live و rerun سبز (6/6) تأیید شد. رفتار fail-closed `/rss.xml` بدون `SITE_URL` https نیز مستند شد.
3. **Secure-cookie روی HTTP استیجینگ** → مرورگر کوکی‌ها را دور می‌ریزد → ۱۰ شکست E2E در نصب (فقط artifact محیط استیجینگ، نه محصول). اصلاح env استیجینگ (lax/no-secure برای http) → ران کامل **101/101**. راهنما هشدار صریح گرفت.

## ۵. کنترل کیفیت نهایی (تفکیک repo از ZIP)

| باتری | repo @ 46ae459 | نصب مستقل ZIP |
|---|---|---|
| backend node --test | **139/139** | — (تست‌ها در ZIP موج‌اند؛ باتری روی repo اجرا شد) |
| vitest / tsc | **113/113** / **0 خطا** | — |
| next build | ✓ 49/49 | ✓ 49/49 |
| Playwright کامل | **101/101** (db30 تازه، 3.3m) | **101/101** (DB تازهٔ نصب، 3.4m) |
| npm audit | backend **0** · frontend **1 moderate** | همان |
| ZIP integrity | `unzip -t` ✓ | استخراج موفق ✓ |

**یافتهٔ امنیتی-عملکردی این مرحله:** `npm audit fix`، next را به 16.5.1 برد که **رگرسیون واقعی** در B-A2/A (بازنشدن منوی موبایل پس از بستن؛ دوبار شکست روی db29) داد — با مقایسهٔ A/B (8/8 سبز روی build 16.4.2 نصب ZIP) تشخیص و **به 16.4.2 pin دقیق** برگشته شد. آسیب‌پذیری moderate باقی‌مانده با تحلیل سطح افشا **پذیرفته و مستند** شد: `use cache` صفر استفاده، routeهای edge صفر، image optimizer فقط منابع محلی، route پروکسی nodejs runtime — هیچ سطح افشای فعال از ۷ advisory وجود ندارد؛ مسیر ارتقا: با انتشار fix در 16.5.x آینده، ارتقا + اجرای الزامیِ suite موشن (B-A2) توصیه شده در UPGRADE-ROLLBACK.

## ۶. Backup و Disaster Recovery

| سنجه | مقدار اندازه‌گیری‌شده روی نصب ZIP |
|---|---|
| Backup Duration | **80ms** (DB 1,097,728B → فایل رمزنگاری 1,463,873B، AES-256-GCM) |
| Backup شامل | DB کامل (auth/session/ledger/CMS/secrets) + `settings.key` + فایل‌های دایرکتوری داده |
| Restore Duration | <۱s + بوت |
| Integrity Result | `integrity: ok` + چک جداول الزامی (users/bookings/ledger) داخل خود اسکریپت |
| بکاپ خراب | fail-closed: رد با احراز GCM، **هیچ** دیتای نیمه‌بازیابی‌شده |
| Login پس از Restore | ✓ (sessions در همان DB) |
| RPO/RTO | تعریف نشده → **تصمیم مالک** (پیشنهاد فنی: RPO=24h cron روزانه، RTO<۱۵min — ثبت در GO-LIVE) |

## ۷. تعیین تکلیف REM-1..5

| REM | وضعیت نهایی | مانع نصب؟ | مانع بهره‌برداری؟ |
|---|---|---|---|
| REM-1 AI Streaming | بدون تغییر — PARTIAL مستند؛ KB-fallback کامل تست‌شده | خیر | خیر (تأخیر پاسخ دستیار) |
| REM-2 CPU Measurement | gVisor معیار ندارد؛ روش جایگزین در SERVER-COMPATIBILITY (load-test.mjs روی سرور واقعی) | خیر | خیر |
| REM-3 Orphan Ledger | trigger append-only + مستند عملیاتی؛ بدون FK — اختیاری در migration آینده | خیر | خیر (مسیر API ندارد) |
| REM-4 ZIP قدیمی | **بسته شد** — ZIP جدید `1.0.0` از `46ae459` + SHA کامل + نصب مستقل 101/101 | — | — |
| REM-5 سرویس‌های خارجی | جدول §۲ همین گزارش + `EXTERNAL-SERVICES-SETUP.md` — همه fail-closed تست‌شده | خیر | ورود واقعی/پرداخت/آپلود/کلاس بدون اتصال مالک فعال نمی‌شوند (طراحی) |

## ۸. اقدامات نیازمند تأیید/اجرا از مالک (برای GO-LIVE)

1. سرور + Node 22 + دامنه + DNS + TLS (تغییر DNS و سرور واقعی = خارج از محدودهٔ این مأموریت).
2. تولید و تنظیم `NIMKAT_SECRET`/`NIMKAT_SETTINGS_KEY`/`NIMKAT_BACKUP_KEY` روی خود سرور (هیچ‌کدام از این گزارش/چت درخواست نشد).
3. `NODE_ENV=production` + cookie flags متناسب معماری (هم‌دامنه: lax؛ دامنهٔ جدای API: none+secure+partitioned) + `TRUST_PROXY` صحیح.
4. تنظیم Kavenegar (apiKey+template)، Zarinpal (merchantId+sandbox=false)، ClamAV، Skyroom (اختیاری) در پنل admin.
5. تغییر شمارهٔ موبایل admin seed (`09120000000`) پس از نخستین بوت.
6. cron بکاپ روزانه + تعیین رسمی RPO/RTO.
7. CSP/HSTS در reverse proxy.
8. تصمیم بازتگ رسمی release (این repo وابسته به دستور مالک برای tag است — قاعدهٔ No-tag حفظ شد).

## ۹. هیچ‌کدام انجام نشد (محدودیت‌های مطلق §۱۴ مأموریت)

Deploy/Demo/Production تغییر نکرد · Auto-Deploy دست نخورد · سرویس پولی/دامنه/خرید/SMS واقعی/پرداخت واقعی صفر · secret واقعی ساخته یا منتقل نشد · همهٔ تست‌ها روی محیط ایزولهٔ محلی با داده مصنوعی.

## ۱۰. تصمیم نهایی

**READY WITH OWNER ACTIONS**

بستهٔ نهایی ساخته و با SHA-256 کامل ثبت شد؛ نصب مستقل از ZIP با **101/101 E2E + 139/139 + 113/113 + tsc:0 + backup/restore واقعی** اثبات شد؛ هستهٔ سیستم سالم است (۳ مأموریت ممیزی متوالی: Final Debug / Stress / Release). مانع فنی مسدودکننده‌ای باقی نیست؛ آنچه باقی است فقط اقدامات مالک‌محور فهرست §۸ است (اتصال سرویس‌های واقعی، سرور/TLS/DNS، secrets روی سرور، تصمیم‌های عملیاتی). این وضعیت به‌معنی اجازهٔ Deploy نیست — آمادگی فنی برای درخواست مجوز Deploy است.

**توقف توسعه از این لحظه** — تا تأیید مالک برای هرگونه Deploy یا تغییر محیط واقعی منتظر می‌مانیم.
