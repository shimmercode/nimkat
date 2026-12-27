# استقرار نیمکت — Next.js + API

## معماری جاری

```text
HTTPS → Nginx → Next.js Node server :5173 → /api rewrite → Express :8000 → SQLite
```

این نسخه SPA استاتیک Vite نیست؛ آپلود `dist` یا try_files به index.html صحیح نیست.
به دو سرویس Node تحت systemd یا یک process manager نیاز است.

## نصب و ساخت

Node 22، ابزار ساخت native dependencyها و فضای writable برای `backend/data` لازم است.

```bash
cd backend
npm ci --omit=dev
# NIMKAT_SECRET را یک secret تصادفی قوی و خارج از مخزن قرار دهید.
# Stage 6.4: NODE_ENV=production is REQUIRED. The API refuses to start without it.
NODE_ENV=production npm start

# در ترمینال جدا
cd frontend
npm ci
npm run build
# متغیرهای server-side در محیط سرویس:
# API_INTERNAL_URL=http://127.0.0.1:8000
# SITE_URL=https://REAL_DOMAIN
npm start
```

نام دامنهٔ واقعی را در `SITE_URL` تنظیم کنید تا sitemap میزبان اشتباه معرفی نکند.
`API_INTERNAL_URL` نباید NEXT_PUBLIC شود و نباید به مرورگر کاربر ارسال شود.

## Production runtime mode (Stage 6.4)

- **Required:** the live API must run with `NODE_ENV=production`. Set it in the service environment
  (systemd `Environment=`, the process manager, or the shell that starts `npm start`).
  Example unit fragment (a template, not installed by this repository):

  ```ini
  [Service]
  WorkingDirectory=/opt/nimkat/backend
  Environment=NODE_ENV=production
  Environment=NIMKAT_DATA_DIR=/var/lib/nimkat/data
  ExecStart=/usr/bin/node src/server.js
  ```

- **`backend/.env` is not loaded.** The API does not read `.env` files (no dotenv dependency). A value written only in
  `backend/.env` is not in the process environment.
- **Missing or invalid value fails closed.** An unset, empty or unsupported `NODE_ENV` (for example `Production`,
  `prod`, `staging`) makes `node src/server.js` exit with `refusing to start: NODE_ENV ...` before the database is opened.
  No database file is created and no demo fixture is seeded.
- **Accepted values:** `production` (live), `development` and `test` (local work and automated tests only).
- **Verify without exposing secrets:** `curl -s -X POST -H 'Content-Type: application/json' -d '{"mobile":"0912XXXXXXX"}' http://127.0.0.1:8000/api/auth/otp/request`
  must not contain `devCode`; `POST /api/admin/bootstrap` must return 404. Do not paste secrets into tickets or logs.
- **Disabled in production:** demo fixture teachers, classes, coupons and the placeholder administrator (never created);
  placeholder mobiles (refused at OTP, session and `/auth/me`); returned OTP codes (`devCode`); the HTTP bootstrap route
  (none exists; the administrator is created only by the operator CLI); relaxed cookie settings.
- **Not a deployment claim.** This repository change does not update any live server. Confirm the running service environment
  after deployment; repository tests use disposable databases only.

## نمونهٔ Nginx

```nginx
server {
    listen 80;
    server_name YOUR_DOMAIN;
    location / {
        proxy_pass http://127.0.0.1:5173;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

TLS و مدیریت سرویس‌ها متناسب با سرور تنظیم شود. API نباید به‌صورت عمومی و بدون
محدودیت شبکه عرضه شود. از `backend/data` با روش سازگار با SQLite/WAL بکاپ بگیرید؛
کپی فایل DB هنگام نوشتن به‌تنهایی بکاپ قابل اتکا نیست.

## محدودیت تولید

کوکی HttpOnly/refresh/revoke و CSRF اکنون پیاده شده‌اند (شرح: `technical/AUTH-SESSIONS.md`).
OTP آزمایشی، SQLite مالی، درگاه/پیامک نمایشی و سایر موارد باز
مناسب تولید نیستند. قبل از انتشار عمومی باید تنظیمات امن API و پراکسی، انتقال limiter/session به زیرساخت هدف، سرویس‌های
واقعی، دیتابیس هدف، تراکنش‌های مالی، بکاپ/restore و آزمون بار تکمیل شوند.
جزئیات در `technical/IMPLEMENTATION-PLAN.md` است.

## متغیرهای API

برای خود سرویس API، NODE_ENV=production و NIMKAT_SECRET تصادفی حداقل ۳۲کاراکتری
الزامی‌اند؛ backend/.env.example صرفاً نمونه است و خودکار خوانده نمی‌شود. تنظیم
COOKIE_SECURE=false در production پذیرفته نیست. APP_ORIGINS را exact و TRUST_PROXY
را فقط برای پراکسی کنترل‌شده تنظیم کنید. بدون SMS adapter، درخواست OTP تولیدی
با 503 رد می‌شود و هیچ کد آزمایشی برنمی‌گرداند. حالت development را برای دورزدن
این محافظت روی دامنهٔ واقعی فعال نکنید.

## دامنهٔ canonical، مجله و RSS

روی سرویس Next.js، `SITE_URL=https://your-real-domain.tld` (بدون مسیر) را با
دامنهٔ واقعی تنظیم کنید؛ `PUBLIC_SITE_URL` نیز پشتیبانی می‌شود. نام بالا فقط
الگوست، نه مقدار قابل استقرار. canonical، Open Graph، JSON-LD، sitemap و RSS
باید همگی به همین دامنه اشاره کنند. مسیرها: `/blog`، `/blog/[slug]`، `/rss.xml`،
`/sitemap.xml` و `/robots.txt`. فقط مقالات منتشرشده وارد feed/sitemap می‌شوند؛
ذخیرهٔ پیش‌نویس مطلب زنده را تغییر نمی‌دهد. RSS تولیدی حداکثر ۵ دقیقه cache دارد.

بدون دامنهٔ معتبر HTTPS، صفحات noindex و sitemap خالی‌اند؛ RSS پیش‌فرض 503 است.
فقط برای پیش‌نمایش خصوصی `NIMKAT_PREVIEW_MODE=true` اجازهٔ RSS با میزبان معتبر
Arena/E2B یا loopback را می‌دهد (private/no-store/noindex). این حالت را جای
تنظیم دامنهٔ تولید استفاده نکنید. دامنهٔ example.test در آزمون‌ها استفاده شد
و روی پیش‌نمایش نهایی تنظیم نیست. شرح قابلیت‌ها و محدودیت‌ها:
`technical/BLOG-GUEST-SUPPORT.md`.
