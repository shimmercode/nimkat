# کاندید انتشار (RC) — نیمکت · شاخهٔ `arena/a0252607-nimkat` · HEAD `e85a02f`

این سند چک‌لیست آماده‌سازی RC را بر اساس همان الزامات دستور (بند RC/§۲۱) جمع می‌کند.
تطبیق واژه‌به‌واژه با سند اصلی ۲۰ آبان امکان‌پذیر نیست چون نسخهٔ اصلی سند تا این لحظه به مخزن داده نشده است؛ این سند بهترین‌تلاش مستندشده است و با رسیدن سند اصلی باید تطبیق داده شود.

## ۱. متغیرهای محیطی (env example)

نمونه‌های کامل و کامنت‌دار موجودند و مرجع‌اند:
- `backend/.env.example` — PORT، NIMKAT_SECRET، COOKIE_SECURE، APP_ORIGINS، TRUST_PROXY، NIMKAT_DATA_DIR، NIMKAT_SETTINGS_KEY (۶۴ hex، جدا از کد نگهداری شود)، PUBLIC_SITE_URL (درگاه)، OLLAMA_URL.
- `frontend/.env.example` — API_INTERNAL_URL / BACKEND_INTERNAL_PORT (پروکسی داخلی)، PUBLIC_SITE_URL.
- هیچ‌گاه `.env` واقعی کامیت نمی‌شود؛ حیاتی‌ها: `NIMKAT_SECRET`، `NIMKAT_SETTINGS_KEY`، `NIMKAT_BACKUP_KEY` (هر سه جدا و با پشتیبان امن).

## ۲. نصب از صفر (نوبت ۲۱ — اجرا و تأیید شد)

```bash
git clone --branch <branch> https://github.com/shimmercode/nimkat.git && cd nimkat
cd backend  && npm install                      # better-sqlite3 prebuild از GitHub Releases
cd ../frontend && npm install
# Backend روی DB خالی (migration خودکار):
cd backend && NIMKAT_DATA_DIR=/abs/data PORT=8000 BIND_HOST=127.0.0.1 node src/server.js
curl http://127.0.0.1:8000/api/health            # {"ok":true,...}
# Frontend:
cd frontend && npx next build
BACKEND_INTERNAL_PORT=8000 API_INTERNAL_URL=http://127.0.0.1:8000 npx next start --port 3000
```
- نتیجهٔ اجرای واقعی در سندباکس: هر دو نصب تمیز؛ DB تازه با **۱۰۴ جدول** ساخته شد (migration کامل)؛ health/login/readiness smoke همه ✓.
- محدودیت سندباکس (LIM-01): دسترسی به `nodejs.org` برای هدرهای node-gyp بسته است؛ prebuild بهتر-sqlite3 از GitHub Releases دریافت می‌شود و در این محیط یک بار با تلاش مجدد نصب شد. اگر روی سرور واقعی هم مشکل بود: `npm_config_target` هدرهای محلی یا `npm ci` با کش.

## ۳. Seed و مدیر اول

- seed واقعی در اولین اجرا روی DB خالی ساخته می‌شود (db.js): کاربران آزمایشی، اساتید، کلاس‌ها، نظرات تأییدشده.
- **مدیر اول:** `09120000000` از seed (OTP روی DB توسعه devCode دارد؛ در production بدون SMS adapter واقعی ورود OTP کار نمی‌کند — بخش ۶). برای Production: پس از اتصال SMS، اولین شمارهٔ مدیر با نقش admin در DB ترفیع داده شود (CLI ادمین/SQL دستی مستقیم روی سرور؛ هرگز endpoint عمومی).

## ۴. Cron و کارهای دوره‌ای

- کارهای داخلی فرایند: `server.js` → `commerceJobs` هر ۶۰ ثانیه (`friendly.expire` + `earnings.settle`)، unref شده؛ SSE cleanup و rate-limitها درون‌حافظه‌ای.
- برای Production: همین فرایند کافی است؛ اگر چند replica اجرا می‌شود، jobها باید تک‌مبأ شوند (مثلاً یک worker اختصاصی یا قفل DB) — **مستند به‌عنوان کار باقی‌ماندهٔ عملیاتی، نه مانع RC**.

## ۵. Proxy و HTTPS

- فرانت پروکسی داخلی دارد (`/api/[...path]` → `BACKEND_INTERNAL_PORT`/`API_INTERNAL_URL`)؛ هدرهای جعل‌شدهٔ کلاینت حذف و `x-forwarded-host` واقعی تنظیم می‌شود (تست zz-proxy-security).
- Backend پشت proxy: `TRUST_PROXY=1` (یا مقدار دقیق) و `COOKIE_SECURE=true` + `COOKIE_SAME_SITE=none/partitioned` فقط زیر HTTPS.
- Health: `GET /api/health` (بدون احراز)، readiness ادمین: `/api/admin/readiness` (productionReady همیشه صادق).

## ۶. سرویس‌های خارجی — وضعیت و فعال‌سازی

| سرویس | پیش‌فرض | وضعیت RC | راهنما |
|---|---|---|---|
| درگاه (Zarinpal) | خاموش + sandbox | بخش داخلی کامل/تست‌شده؛ اتصال واقعی نیازمند حساب مالک | `PUT /api/admin/integrations/payment` + merchantId؛ بدون آن همهٔ charge درگاهی ۵۰۳ صریح |
| SMS/OTP | devCode فقط توسعه | Production بدون SMS واقعی OTP نمی‌دهد (هیچ devCode/logی در production) | اتصال Adapter SMS به auth — نیازمند پنل پیامک مالک |
| ClamAV (منابع) | خاموش، fail-closed | ۵۰۳ صریح در نبود اسکنر (تست‌شده) | `docs/aban-1405/MATERIALS-CLAMAV-OPERATIONS.md` |
| کلاس آنلاین (Skyroom) | خاموش | پنجرهٔ ورود/Adapter تست‌شده؛ اتصال واقعی نیازمند حساب | `PUT /api/admin/integrations/classroom` (دامنه + apiKey + webhookSecret≥32) |

## ۷. Backup / Restore (CLI عملیات — اجرا و تأیید شد)

```bash
NIMKAT_BACKUP_KEY=<64-hex-جدا> node backend/scripts/backup.js backup <dataDir> <file.nkbin>
NIMKAT_BACKUP_KEY=<64-hex-جدا> node backend/scripts/backup.js restore <file.nkbin> <newDataDir>
```
- آزمون واقعی نوبت ۲۱: backup دیتابیس DB مرجع (1.4MB، رمزنگاری‌شده) و restore با `integrity:"ok"` ✓.
- restore هرگز روی مسیر موجود نمی‌نویسد؛ endpoint وب ندارد (فقط CLI اپراتور).

## ۸. رفع خطا (Troubleshooting سریع)

- «ارتباط با سرور برقرار نشد» در فرانت → `API_INTERNAL_URL`/`BACKEND_INTERNAL_PORT` غلط است.
- ۴۰۳ CSRF_REJECTED → کوکی `nk_csrf` از مرورگر با هدر `x-csrf-token` ارسال نمی‌شود.
- ۵۰۳ درگاه/اسکنر → سرویس خارجی متصل نیست (عمداً fail-closed است، باگ نیست).
- fail سitemap در هارنس → `API_INTERNAL_URL` ست نشده (sitemap مستقیم به backend می‌زند).

## ۹. Upgrade و Rollback

- Upgrade: توقف سرویس → کد جدید → اجرا روی همان `NIMKAT_DATA_DIR` (migrationها append-only و idempotent هستند؛ اجرا روی DB تازه در همهٔ ران‌های مرجع اثبات شد) → health check → بازگشت ترافیک.
- Rollback: نگه‌داشتن tag/commit قبلی؛ بازگردانی از backup بخش ۷ در صورت تغییر مخرب DB؛ `settings.key` را جداگانه نگه‌دارید (بدون آن داده‌های رمز IBAN خوانده نمی‌شوند).
