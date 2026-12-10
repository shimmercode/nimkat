# RENDER-TO-SERVER-TRANSFER — نقشهٔ انتقال Nimkat از Render به سرور کارفرما

> تاریخ: ۲۰۲۶-۱۲-۰۶ · مبنا: نسخهٔ هدف پذیرش **`3fb4fe5`** (m35) · HEAD مخزن `3ea2444` (فقط ابزارهای m36 — بدون اثر روی اپ).
> استراتژی مصوب: **Render = محیط موقت تست و پذیرش؛ مقصد نهایی = سرور اختصاصی کارفرما.**
> رعایت‌شده: بدون هزینه/پلن/دیسک Render (بند۱/۹) · بدون تغییر معماری برای Render (بند۲) · **بدون Deploy روی production** (بند۱۰) · بدون توسعهٔ قابلیت جدید یا میمیزی گسترده.

## ۰. چکیدهٔ وضعیت (Snapshot)

| مورد | مقدار | شاهد |
|---|---|---|
| Branch / HEAD | `arena/a0252607-nimkat` · `3ea2444` (۲ فایل ابزار m36) · push ✓ | `git log` |
| نسخهٔ هدف پذیرش | **`3fb4fe5`** (m35) ✓ روی origin | `git` |
| شاخهٔ اصلی | `origin/main = f19f5e1` — **۰ جلو / ۸۳ عقب**؛ نسخهٔ جدیدتر تأییدشده در main **وجود ندارد** | `git rev-list` |
| سرویس اصلی | `https://nimkat-frontend.onrender.com/` زنده ✓ | `fetch_page` |
| نسخهٔ مستقر | **قطعاً قدیمی‌تر از `3fb4fe5`** (کاورهای وبلاگ با پسوند `.png`؛ m35 تبدیل به `.webp` کرد) · SHA دقیق: **نامشخص** (پنل/API از این محیط بسته‌اند) | HTML ریشه |
| دیتابیس سرویس | **زنده و خواندنی** ✓ — `/api/health` → `{"ok":true,"service":"nimkat-api","version":"1.0.0"}` · `/api/promotions/home` → 200 | `fetch_page` |
| Disk / پایداری داده | **نامشخص** (پنل بسته) → ریسک از‌دست‌رفتن داده **ردنشده** | — |
| Deploy انجام‌شده در این مأموریت | **هیچ** (بند۱۰ رعایت شد) | — |

## ۱. مقایسهٔ نسخهٔ هدف `3fb4fe5` با نسخهٔ فعلی سرویس اصلی (بند۴)

### ۱.۱ آمار diff (با revهای صریح)

| از → به | فایل | افزوده | کاسته |
|---|---|---|---|
| `origin/main` (`f19f5e1`) → `3fb4fe5` | ۴۴۷ | **+۹۲٬۷۳۰** | −۳٬۸۸۱ |
| m34-pin (`9316232`) → `3fb4fe5` | ۵۱ | **+۲۳٬۱۰۷** | −۲۷ |

- **۸۳ کامیت** بین `main` و هدف — شامل دو کامیت **m34** (بازیابی بنر/اسلایدر Home + اسناد Release) و کامیت **m35** (ممیزی و بهینه‌سازی عملکرد) به‌علاوهٔ توسعهٔ میانی پلتفرم.
- بازهٔ `9316232 → 3fb4fe5` عمدتاً **خودِ m35** است: ۷ سند `docs/performance/` + اصلاحات CLS (league768: 0.259→0.060)، WebP کاورهای بلاگ (خانه −۹۲KB)، SWR، هدرهای cache، `fetchpriority` LCP، رفع N+1 لیگ.

### ۱.۲ نشانگرهای runtime روی سرویس اصلی

| نشانگر | مشاهده روی production | قدرت تفکیک |
|---|---|---|
| پسوند کاور وبلاگ | `images/blog/*.png` | ✅ **قطعی: نسخهٔ مستقر m35 نیست** (m35 فقط `.webp` تحویل می‌دهد) |
| اسلایدر نظرات / بنرها | موجود | ❌ نامتمایز — متن در `f19f5e1` و `3fb4fe5` هر دو هست (`frontend/src/blocks/home-blocks-2.jsx`) |
| `/api/health` | موجود | ❌ نامتمایز — در هر دو هست |

**جمع‌بندی بند۴:** نسخهٔ مستقر قطعاً **pre-m35** است؛ محدودهٔ محتمل: `f19f5e1` یا `9316232` (m34) یا میان‌تراز. **تعیین SHA دقیق فقط از پنل/API Render ممکن است** (کانال‌های این محیط بسته‌اند → مورد باقی‌ماندهٔ شمارهٔ ۳). مغایرت با هدف روشن است: تا `3fb4fe5` روی production نیست؛ طبق بند۱۰ Deploy پذیرش فعلاً متوقف است.

## ۲. مناسب بودن نسخهٔ فعلی Render برای تست و پذیرش موقت (بند۳)

- **محیط: مناسب (موقت)** — شواهد: health ✓ · زنجیرهٔ API عمومی سالم ✓ · SSR صفحات ✓ · **صفر هزینه** (هیچ پلن/دیسک/سرویس جدیدی ساخته نشد).
- **نسخهٔ مستقر: نامناسب به‌عنوان شیء پذیرش** — پذیرش باید علیه `3fb4fe5` باشد، نه ساختمان فعلی → نیازمند deploy است که بند۱۰ آن را تا تأیید Disk/روش بکاپ متوقف کرده (مورد باقی‌ماندهٔ ۱).
- **محدودیت‌های Render برای پذیرش (بدون تغییر معماری — بند۲):**
  - دیسک تأییدنشده → هر داده‌ای که در حین پذیرش نوشته شود ممکن است با deploy بعدی از بین برود → پذیرش «قابلیتی/بدون دادهٔ ارزشمند»، نه پذیرش داده.
  - پلن رایگان: cold start و CPU اشتراکی → اعداد سرعت روی Render فقط **شاخص**‌اند؛ سنجش قطعی عملکرد روی سرور مقصد (محدودیت اندازه‌گیری‌شده: سقف ~۱٬۹۲۰ RPS روی ۲vCPU — SERVER-COMPATIBILITY).
  - تست مرورگری/نوشتنی و Lighthouse از این سندباکس ممکن نیست (بدون مرورگر؛ فایروال exit35) → اجرا توسط مالک یا روی سرور مقصد.

## ۳. محل دیتابیس و فایل‌های ذخیره‌شده + روش Backup/Restore (بند۵)

### ۳.۱ محل داده

| محیط | مسیر | محتوا |
|---|---|---|
| Render (تک‌سرویس — `frontend/scripts/start-render.cjs` = Next + backend توکار) | `NIMKAT_DATA_DIR` یا پیش‌فرض `backend/data/` داخل کانتینر | `nimkat.db` (کاربران، رزروها، ledger مالی، CMS، `service_settings` با secrets رمزنگاری‌شده) · `editor-media/` (فایل‌های رسانه) |
| سرور مقصد (پیشنهادی) | `/var/lib/nimkat/data` (با `NIMKAT_DATA_DIR`) | همان ساختار |

- **کلید رمزنگاری secrets:** `NIMKAT_SETTINGS_KEY` (env، دقیقاً ۶۴ hex، در production **اجباری** — `backend/src/modules/settings/store.js`). **انتقال دقیق و ثابتِ همین کلید، شرط بازشدن secrets پرداخت/پیامک پس از جابه‌جایی است**؛ تعویض کلید = بازتنظیم Integrations (INSTALLATION-GUIDE §۱۰). فایل `settings.key` در data dir فقط fallback توسعه است (NODE_ENV≠production).

### ۳.۲ روش Backup/Restore (تأییدشده روی همین commit)

- ابزار رسمی: **`backend/scripts/backup.js`** — `backup <dataDir> <out.enc>` و `restore <in.enc> <outDir>` با AES-256-GCM + بررسی integrity (fail-closed؛ بکاپ خراب هیچ‌چیز نمی‌نویسد).
- پوشش: **کل `NIMKAT_DATA_DIR`** = DB + همهٔ فایل‌های کاربر (بدون نیاز به فهرست تک‌تک).
- اثبات واقعی ثبت‌شده: خروجی بکاپ `{"bytes":1,097,728,...}` زیر ۱ ثانیه؛ restore `{"restored":true,"integrity":"ok"}`؛ روال کامل + صحت‌سنجی (شمار ردیف‌ها، جمع ledger، ورود مجدد): **`docs/production/BACKUP-RESTORE.md`**.
- Cron مقصد (پیشنهادی): روزانه ۰۳:۳۰ + نگه‌داری ۳۰روز (BACKUP-RESTORE §۴).

### ۳.۳ ⚠️ گلوگاه حیاتی پیش از هر Deploy روی Render (بند۵/۱۰)

- بدون تأیید Disk از پنل، دیتابیس فعلی Render **احتمالاً فرار** است و **با اولین deploy از بین می‌رود**.
- **خروج‌گرفتن فایل از Render با کانال‌های موجود غیرممکن است:** پنل/API از این محیط بسته (curl exit35)؛ Web shell در پلن رایگان نیست؛ در پنل دکمهٔ دانلود فایل وجود ندارد؛ **endpoint خروجی کامل DB در اپ وجود ندارد** (بررسی شد: صفر مورد `res.download|/export|/dump` — ساختنش = توسعهٔ قابلیت جدید = ممنوع).
- استنتاج (**تأیید نشده**): جریان ورود/ثبت‌نام بر پایهٔ OTP است و در production بدون SMS با 503 رد می‌شود (fail-closed — INSTALLATION §۷) → اگر SMS فعال نباشد، دادهٔ کاربر واقعی نمی‌تواند انباشته شود و DB = seed. تأیید قطعی: پنل admin → Integrations.
- **تصمیم مالک لازم است:** (الف) پذیرش **شروع تمیز** با دادهٔ seed در سرور مقصد، یا (ب) روشی برای استخراج دادهٔ فعلی Render (نیازمند دسترسی پنل/مالک).

## ۴. نقشهٔ انتقال از Render به سرور کارفرما

| مرحله | اقدام | مسئول | خروجی/تأیید |
|---|---|---|---|
| ۰ | تأیید Disk/وضعیت دادهٔ Render از پنل + تصمیم دربارهٔ دادهٔ فعلی (§۳.۳) | مالک | گزارش کتبی |
| ۱ | پذیرش موقت `3fb4fe5` روی Render (پس از مرحلهٔ ۰؛ طبق بند۱۰ **فعلاً متوقف**) | مالک/داشبورد | تست قابلیت‌ها |
| ۲ | تهیهٔ سرور مقصد (طبق §۵) | مالک | سرور آماده |
| ۳ | نصب بسته: استخراج `nimkat-release-3fb4fe5.zip` در `/opt/nimkat` طبق `INSTALLATION-GUIDE.md` (پیشوند واقعی: `nimkat-release-3fb4fe5/`) | مالک | `/api/health` ✓ |
| ۴ | انتقال Secretها (`NIMKAT_SECRET`، `NIMKAT_SETTINGS_KEY`، …) از **کانال امن** — هرگز در چت/ticket | مالک | env تکمیل |
| ۵ | انتقال داده: بکاپ `.enc` از مبدأ → `restore` در `/var/lib/nimkat/data` (یا شروع تمیز — تصمیم مرحلهٔ ۰) | مالک | `integrity:"ok"` + برابری شمار ردیف‌ها |
| ۶ | اتصال سرویس‌ها به ترتیب GO-LIVE §۵: Kavenegar → Zarinpal → ClamAV → Skyroom → Ollama | مالک | EXTERNAL-SERVICES §۶ |
| ۷ | systemd (`nimkat-api` + `nimkat-web`) + reverse proxy (SSE `proxy_buffering off`، XFF صریح) + فایروال + cron بکاپ | مالک | GO-LIVE §۱–۲ |
| ۸ | DNS `nimkat.ir` → سرور جدید + Let's Encrypt + HSTS | مالک | HTTPS ✓ |
| ۹ | تأیید نهایی: health · ورود SMS · رزرو+پرداخت+refund · پنل admin · برابری شمار ردیف/ledger · GO-LIVE §۶ | مالک + ما | امضای پذیرش |
| Rollback | نگه‌داشتن env + بکاپ قبلی؛ بازگردانی DNS؛ روال `UPGRADE-ROLLBACK.md` | مالک | بازگشت ممکن ✓ |

## ۵. الزامات سرور مقصد (بند۷) — خلاصهٔ sourced از `SERVER-COMPATIBILITY.md` (مقادیر اندازه‌گیری‌شده؛ بدون عدد فرضی)

| حوزه | الزام |
|---|---|
| OS / Runtime | Linux x86_64 (پیشنهاد Ubuntu 22.04 LTS / Debian 12) · **Node.js v22.x** (تست‌شده 22.22.x) · npm همراه |
| Database | **SQLite3 داخلی** با better-sqlite3 v13 (باینری پیش‌ساخته — بدون کامپایل)؛ بدون PostgreSQL/Redis/Queue |
| منابع | RAM حداقل **۱٫۲GB** (پیشنهاد 2GB + swap 1GB) · CPU ۲ هسته · Disk حداقل **۳GB** (پیشنهاد 20GB SSD: رشد DB + رسانه + بکاپ‌ها) |
| HTTPS | **الزامی** (Secure cookies فقط روی HTTPS) — Let's Encrypt در reverse proxy + HSTS |
| Reverse Proxy | nginx/Caddy: `/` → :3000 ، `/api/*` → :8000 (یا rewrites نکست — فقط یکی) · **`proxy_buffering off` برای SSE** (`/api/events`) · `client_max_body_size` ≥ 5m (نمونهٔ GO-LIVE: 6m؛ بیشینهٔ واقعی آپلود 5MB) · timeout ≥ 60s · بدون double-gzip · X-Forwarded-For صریح + `TRUST_PROXY=1` |
| WebSocket / Worker | لازم نیست (realtime از SSE است) · Queue worker وجود ندارد |
| Process | systemd دو واحد `nimkat-api` و `nimkat-web` (Restart=always) — الگو در GO-LIVE §۲ |
| Cron | **فقط بکاپ روزانه** (BACKUP-RESTORE §۴)؛ job اپلیکیشنی دیگری لازم نیست (تسویهٔ ۶۰ثانیه‌ای داخل‌پردازه است) |
| فایروال | 8000/3000 فقط localhost · 443 عمومی |
| سرویس‌های خارجی | **Kavenegar (SMS)** — الزامی برای ورود · **Zarinpal** — الزامی برای فروش · ClamAV — آپلود جزوه (fail-closed بدون آن) · Skyroom — کلاس آنلاین (اختیاری) · Ollama — دستیار (اختیاری) · **SMTP: ندارد** (اعلان‌ها درون‌برنامه‌ای) · Redis/CDN/ObjectStorage خارجی: **ندارد** — فایل‌ها محلی‌اند |

## ۶. انتقال‌پذیری اطلاعات کاربران، رزروها، تراکنش‌ها و فایل‌ها (بند۸)

- **همهٔ داده‌های رکوردی در یک جا:** `nimkat.db` — کاربران، رزروها، ledger/تراکنش‌ها (append-only)، CMS، `service_settings` (secretهای رمزنگاری‌شده) → انتقال = کپی/bکاپ همان فایل ✓ (۱۰۴ جدول، migration/seed خودکار و idempotent).
- **فایل‌ها:** زیر `NIMKAT_DATA_DIR` (`editor-media/` و …) → همان بکاپ ✓.
- **اثبات بازیابی (BACKUP-RESTORE §۳):** `integrity:"ok"` → برابری شمار ردیف‌ها → برابری جمع هر حساب ledger → ورود مجدد کاربر (auth_sessions در همان DB است).
- **غیرقابل انتقال (صریح):** وضعیت ephemeral کانتینر Render اگر دیسک نباشد (§۳.۳) · حافظهٔ در لحظهٔ SSE (بی‌اثر — با restart بازسازی می‌شود).

## ۷. وضعیت آمادگی Release (بند۶)

| مشخصه | مقدار |
|---|---|
| فایل | `dist/nimkat-release-3fb4fe5.zip` |
| SHA-256 | `7c0f8229ce424c5ae8a39250b03d1e0d5699899fcf12801dc6a4ef106e525409` |
| حجم / فایل / پیشوند | 7,489,257 B · ۱۰۰۶ فایل · `nimkat-release-3fb4fe5/` · مبنا: commit `3fb4fe5` |
| سلامت آرشیو | `unzip -t` → **No errors detected** ✓ |
| محتوای نصب | backend + frontend با **هر دو `package-lock.json`** · ۳× `.env.example` · کل `docs/production/` (INSTALLATION-GUIDE، SERVER-COMPATIBILITY، BACKUP-RESTORE، EXTERNAL-SERVICES-SETUP، GO-LIVE-CHECKLIST، PRODUCTION-ENVIRONMENT، UPGRADE-ROLLBACK و …) · `backend/scripts/backup.js` · `nginx.conf` · `docker-compose.yml` + `Dockerfile.backend` + `Dockerfile.frontend` · `SETUP.md` / `ARCHITECTURE.md` / `README.md` |
| **وضعیت** | **✅ آمادهٔ نصب مستقل** — راهنمای اجرا: `docs/production/INSTALLATION-GUIDE.md` (آزموده‌شده روی نصب مستقل واقعی) |
| نکتهٔ عملی | در INSTALLATION-GUIDE پیشوند نمونه قدیمی است (`nimkat-final-delivery-1.0.0`) — هنگام استخراج، جایگزینی با پیشوند واقعی بالا |
| دو مسیر نصب | (الف) systemd + nginx طبق GO-LIVE-CHECKLIST · (ب) `docker-compose up` (volume سراسری `nimkat_data` = persistent ✓) |

ZIP روی `3fb4fe5` مانده و طبق بند۱۰ بازسازی **نشد** (تغییرات این سند صرفاً مستنداتی‌اند و به بستهٔ پذیرش اضافه نشدند تا SHA ثبت‌شده پابرجا بماند).

## ۸. فهرست موارد باقی‌مانده

| # | مورد | مسئول |
|---|---|---|
| ۱ | **حیاتی:** تأیید وجود Disk/پایداری دادهٔ Render از پنل + تصمیم دربارهٔ دادهٔ فعلی (استخراج با کانال‌های موجود ممکن نیست؛ احتمالاً seed) — پیش‌نیاز هر deploy | مالک |
| ۲ | **متوقف (بند۱۰):** Deploy پذیرش `3fb4fe5` روی سرویس اصلی، پس از مورد ۱ | مالک/داشبورد |
| ۳ | SHA دقیق نسخهٔ مستقر روی Render — فقط از پنل/API (کانال‌های این محیط بسته است) | مالک |
| ۴ | راه‌اندازی SMS/Kavenegar و Zarinpal (+اختیاری ClamAV/Skyroom/Ollama) — بدون SMS، ورود در production ممکن نیست | مالک |
| ۵ | تصمیم رسمی RPO/RTO (پیشنهاد فنی: RPO=24h، RTO<15min — BACKUP-RESTORE §۵) | مالک |
| ۶ | تغییر شمارهٔ admin seed (`09120000000`) پس از اولین بوت مقصد | مالک |
| ۷ | سرور مقصد + DNS + TLS (مراحل ۲ و ۸ نقشه) | مالک |
| ۸ | تست پذیرش مرورگری و معیارهای سرعت واقعی (LCP/CLS/INP/TTFB/P95 + load-test.mjs) — از سندباکس فعلی blocked؛ اجرا روی سرور مقصد یا سیستم مالک | مالک + ما |
| ۹ | یک restore آزمایشی کامل پیش از GO-LIVE (GO-LIVE §۶) | مالک |

## ۹. رعایت محدودیت‌ها

- هیچ هزینه، پلن، دیسک یا سرویس پولی/جدیدی ایجاد نشد (بند۱/۹) ✓
- معماری و قابلیت‌ها برای محدودیت‌های Render تغییر نکرد — SQLite تک‌سرویس دست‌نخورده (بند۲) ✓
- هیچ Deploy روی production انجام نشد (بند۱۰) ✓
- دیتابیس/Disk/دادهٔ کاربر حذف یا بازسازی نشد ✓ · هیچ Secret افشا یا تغییر نکرد ✓
- توسعهٔ قابلیت جدید یا میمیزی گستردهٔ مجدد نشد — فقط مستندسازی و بازبینی اسناد موجود ✓
