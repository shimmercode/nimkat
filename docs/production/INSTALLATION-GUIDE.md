# راهنمای نصب نیمکت (Nimkat) — نصب مستقل از بستهٔ ZIP

> این سند برای اجرا روی سرور مقصد نوشته شده و به Workspace توسعه نیازی ندارد.
> تمام دستورها آزموده شده‌اند روی نصب مستقل از `nimkat-final-delivery-1.0.0.zip` (گزارش: `FINAL-RELEASE-REPORT.md`).

## ۰. پیش‌نیازها

| پیش‌نیاز | نسخهٔ دقیق مورد تأیید | روش بررسی |
|---|---|---|
| Node.js | v22.x (تست‌شده: 22.22.3) | `node --version` |
| npm | نسخهٔ همراه Node 22 | `npm --version` |
| unzip | هر نسخهٔ استاندارد | `unzip -v` |
| OpenSSL | هر نسخهٔ ≥1.1 | `openssl version` |
| curl | هر نسخه | `curl --version` |

فایروال/سیستم‌عامل: Linux x86_64 (تست‌شده روی لینوکس). Windows پشتیبانی رسمی ندارد.

## ۱. استخراج بسته

```bash
mkdir -p /opt/nimkat && cd /opt/nimkat
unzip nimkat-final-delivery-1.0.0.zip
cd nimkat-final-delivery-1.0.0
ls   # انتظار: backend/ frontend/ docs/ dist*(فقط RC قدیمی)/ .env.example
```

**بررسی موفقیت:** فایل `backend/src/server.js` و `frontend/package.json` وجود دارند.

## ۲. ایجاد Environment (پیش از نصب)

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

سپس مقادیر را طبق `docs/production/PRODUCTION-ENVIRONMENT.md` پر کنید. حداقلِ لازم برای بوت (حالت بدون TLS مستقیم — پشت reverse proxy):

```bash
# backend/.env  (فقط نام متغیر — مقدارها را روی سرور تولید کنید)
NODE_ENV=production
PORT=8000
NIMKAT_DATA_DIR=/var/lib/nimkat/data
NIMKAT_SECRET=<64hex با: openssl rand -hex 32>
NIMKAT_SETTINGS_KEY=<64hex با: openssl rand -hex 32>
PUBLIC_SITE_URL=https://YOUR-DOMAIN
SITE_URL=https://YOUR-DOMAIN
APP_ORIGINS=https://YOUR-DOMAIN
COOKIE_SECURE=true
COOKIE_SAME_SITE=none
COOKIE_PARTITIONED=true
TRUST_PROXY=1
NIMKAT_CLAMD_HOST=127.0.0.1
NIMKAT_CLAMD_PORT=3310
OLLAMA_URL=http://127.0.0.1:11434
```

**هشدارهای ثبت‌شده در نصب آزمایشی همین ZIP:**
- خط‌های کامنت‌شدهٔ `.env.example` را حتماً **uncomment و مقدار** دهید — متغیری که فقط کامنت بماند (مثل `NIMKAT_DATA_DIR`) اعمال نمی‌شود و سرور روی مسیر پیش‌فرض `backend/data` می‌رود.
- `COOKIE_SECURE=true` فقط روی HTTPS معنا دارد؛ روی تست محلی http مرورگر کوکی‌ها را دور می‌ریزد و همهٔ جریان‌های ورود می‌شکنند. برای تست روی http فقط: `COOKIE_SECURE=false, COOKIE_SAME_SITE=lax, COOKIE_PARTITIONED=false`.
- `SITE_URL` باید با **https** باشد وگرنه `/rss.xml` با 503 صریح رد می‌کند (طراحی fail-closed برای canonical URL).
- فرانت را همیشه با env ست‌شده بیلد کنید (`set -a && . ./.env && set +a && npx next build`)؛ در غیر این صورت صفحات prerender بدون دادهٔ CMS بیلد می‌شوند.

```bash
# frontend/.env
BACKEND_INTERNAL_PORT=8000
API_INTERNAL_URL=http://127.0.0.1:8000
NEXT_TELEMETRY_DISABLED=1
```

**هشدار:** هرگز `NIMKAT_SECRET`/`NIMKAT_SETTINGS_KEY` را در چت یا ticket نفرستید؛ فقط روی خودِ سرور تنظیم کنید.

## ۳. نصب وابستگی‌ها

```bash
cd backend && npm ci        # خروجی مورد انتظار: "added N packages"
cd ../frontend && npm ci    # خروجی مورد انتظار: "added N packages"
```

**بررسی موفقیت:** بدون خطای gyp/باینری؛ `better-sqlite3` باینری پیش‌ساخته دارد و نیاز به کامپایل نیست.

## ۴. بیلد فرانت‌اند

```bash
cd frontend && npx next build
```

**خروجی مورد انتظار:** `✓ Compiled successfully` + «Generating static pages … 49/49».

**رفع خطای رایج:** اگر `API_INTERNAL_URL` خالی باشد، صفحه‌های SSR هنگام build به API نمی‌رسند؛ فقط سرور شروع می‌شود و خطا هنگام اجرای درخواست اول ظاهر می‌شود — مقدار را ست کنید و build را تکرار کنید.

## ۵. اجرای سرویس‌ها (تست دستی)

**نکتهٔ مهم:** سرور فایل `.env` را به‌طور خودکار نمی‌خواند؛ این فایل توسط systemd `EnvironmentFile` مصرف می‌شود. برای تست دستی، متغیرها را صریح به محیط بدهید:

```bash
cd backend && set -a && . ./.env && set +a && node src/server.js
# انتظار: «Nimkat API listening on http://0.0.0.0:8000»
cd frontend && set -a && . ./.env && set +a && npx next start --port 3000
# انتظار: «✓ Ready»
```

برای اجرای پایدار از systemd (الگوی سرویس‌ها در `GO-LIVE-CHECKLIST.md` §۲) استفاده کنید.

## ۶. Health / Readiness

```bash
curl -s http://127.0.0.1:8000/api/health
# انتظار: {"ok":true,"service":"nimkat-api","version":"1.0.0"}
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/
# انتظار: 200
```

Readiness (نیازمند نشست admin): `GET /api/admin/readiness` — خروجی همیشه شامل `productionReady:false` و چک‌های https/storage/provider-tests است؛ این صادقانه است و با تنظیم مالک به‌روز می‌شود.

## ۷. Migration و Seed — نکتهٔ مهم

Migration و Seed **خودکار در بوت** اجرا می‌شوند (`backend/src/db.js`, idempotent با `CREATE TABLE IF NOT EXISTS`):
- نخستین بوت روی دیتای خالی: ۱۰۴ جدول ساخته می‌شود و seed محتوایی (کاربر مدیر، کلاس‌های نمونه، مقالات، صفحات) درج می‌شود.
- اجرای مجدد (restart): امن؛ هیچ داده‌ای دوباره ساخته نمی‌شود.

**حساب مدیر اولیه:** در seed، کاربر admin با شمارهٔ `09120000000` ساخته می‌شود. ورود = جریان OTP سه‌مرحله‌ای `/login`. در production بدون SMS فعال، این ورود با 503 صریح رد می‌شود (fail-closed) — SMS را طبق `EXTERNAL-SERVICES-SETUP.md` §۱ تنظیم کنید، یا قبل از GO-LIVE موقتاً در staging با dev OTP تست کنید (فقط وقتی `NODE_ENV != production`).

**تغییر شمارهٔ admin:** پس از نخستین بوت و قبل از باز کردن سرویس به اینترنت، با یک نشست admin، شمارهٔ مدیر را از پنل مدیریت کاربران تغییر دهید (شمارهٔ seed عمومی است و نباید live بماند).

## ۸. تست نصب مجدد Migration/Seed

```bash
# پس از بوت اول:
systemctl restart nimkat-api
curl -s http://127.0.0.1:8000/api/health   # 200 دوباره؛ شمار ردیف‌ها تغییری نمی‌کند
```

## ۹. Backup و Restore (خلاصه)

```bash
# بکاپ (دایرکتوری داده → فایل رمزنگاری‌شده):
NIMKAT_BACKUP_KEY=$(openssl rand -hex 32) node backend/scripts/backup.js backup /var/lib/nimkat/data /var/backups/nimkat-$(date +%F).enc
# بازیابی:
NIMKAT_BACKUP_KEY=<همان کلید> node backend/scripts/backup.js restore /var/backups/nimkat-2026-12-07.enc /var/lib/nimkat/data-restored
```

جزئیات کامل: `docs/production/BACKUP-RESTORE.md`.

## ۱۰. رفع خطاهای بوت

| نشانه | علت | اقدام |
|---|---|---|
| `SQLITE_CANTOPEN` هنگام بوت | `NIMKAT_DATA_DIR` نامعتبر/بدون دسترسی نوشتن | مسیر را بسازید و مالکیت کاربر سرویس را بدهید |
| `NIMKAT_SETTINGS_KEY` خطا در decrypt | کلید عوض شده روی دادهٔ موجود | کلید قبلی را بازگردانید؛ عوض‌کردن کلید = بازتنظیم Integrations |
| فرانت 502 روی همهٔ APIها | `API_INTERNAL_URL` اشتباه یا API down | با curl سلامت 8000 را چک کنید |
| ورود با «سرویس پیامک فعال نیست» | production + SMS غیرفعال | رفتار درست fail-closed است؛ SMS را تنظیم کنید |
