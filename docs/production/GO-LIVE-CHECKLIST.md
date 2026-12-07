# GO-LIVE-CHECKLIST — چک‌لیست راه‌اندازی واقعی

> وضعیت فعلی پروژه: بستهٔ تحویل آماده و نصب مستقل آن اثبات شده. هر موردِ این چک‌لیست که نیاز به سرور/حساب واقعی دارد با «مالک» علامت خورده است.

## ۱. زیرساخت

- [ ] **مالک** سرور لینوکسی x86_64 با Node.js 22 نصب (طبق SERVER-COMPATIBILITY).
- [ ] **مالک** دامنه + رکورد DNS → سرور (تغییر DNS نیازمند اقدام مالک).
- [ ] **مالک** TLS صادر شود (Let's Encrypt) و HSTS ست شود.
- [ ] **مالک** reverse proxy: مسیر `/` → :3000، `/api/*` → :8000 (یا الگوی next rewrites فعال؛ فقط یکی)، `X-Forwarded-For` صریح، `proxy_buffering off` برای SSE، `client_max_body_size 6m`.
- [ ] فایروال: 8000/3000 فقط localhost.

## ۲. سرویس‌های systemd

```ini
# /etc/systemd/system/nimkat-api.service
[Unit]
Description=Nimkat API
After=network.target
[Service]
User=nimkat
WorkingDirectory=/opt/nimkat/nimkat-final-delivery-1.0.0/backend
EnvironmentFile=/opt/nimkat/nimkat-final-delivery-1.0.0/backend/.env
ExecStart=/usr/bin/node src/server.js
Restart=always
[Install]
WantedBy=multi-user.target
```

```ini
# /etc/systemd/system/nimkat-web.service
[Unit]
Description=Nimkat Web
After=network.target
[Service]
User=nimkat
WorkingDirectory=/opt/nimkat/nimkat-final-delivery-1.0.0/frontend
EnvironmentFile=/opt/nimkat/nimkat-final-delivery-1.0.0/frontend/.env
ExecStart=/usr/bin/npx next start --hostname 0.0.0.0 --port 3000
Restart=always
[Install]
WantedBy=multi-user.target
```

لاگ: `journald` با `SystemMaxUse=200M` (log rotation — واقعی و کافی؛ هیچ لاگ‌رایتر خارجی لازم نیست).

## ۳. Environment

- [ ] `NODE_ENV=production` — بدون آن SMS/dev-OTP و درگاه dev فعال می‌مانند!
- [ ] `NIMKAT_SECRET` و `NIMKAT_SETTINGS_KEY` = دو مقدار مستقل `openssl rand -hex 32`
- [ ] `PUBLIC_SITE_URL`/`APP_ORIGINS`/`SITE_URL` = دامنهٔ واقعی
- [ ] `TRUST_PROXY=1` (پشت nginx) · `COOKIE_SECURE=true` · `COOKIE_SAME_SITE=none` (دامنهٔ جدای API) یا `lax` (هم‌دامنه)
- [ ] `NIMKAT_AUTO_LISTEN` در prod **ست نشود**

## ۴. امنیت پس از بوت

- [ ] تغییر شمارهٔ موبایل کاربر admin seed (`09120000000`) به شمارهٔ واقعی مدیر — این شماره در seed عمومی است.
- [ ] `GET /api/admin/readiness` → بررسی صادقانهٔ چک‌ها (productionReady تا اتصال‌های واقعی false می‌ماند — این عمدی است).
- [ ] پاسخ 500 نباید stack trace داشته باشد (تست: یک درخواست خراب → فقط پیام فارسی عمومی).
- [ ] CSP/frame-ancestors/HSTS در لایهٔ proxy ست شود (تنها مورد امنیتی خارج از کد).

## ۵. اتصال سرویس‌ها (همه «مالک» — ترتیب پیشنهادی)

1. SMS (کاوه‌نگار) → تست ورود واقعی.
2. Zarinpal (merchantId + sandbox=false) → یک پرداخت واقعی کم‌مبلغ آزمایشی + یک refund.
3. ClamAV → نصب clamav-daemon + فعال‌سازی materials → آپلود آزمایشی.
4. Skyroom (اختیاری) → ساخت یک کلاس آزمایشی.
5. Ollama (اختیاری) → نصب qwen2.5:7b → engine=ollama → پرسش آزمایشی.

## ۶. تأیید نهایی

- [ ] cron بکاپ روزانه فعال (`BACKUP-RESTORE §۴`) + یک restore آزمایشی موفق در staging.
- [ ] بار واقعی اولیه با `load-test.mjs` (frontend/tools) روی سرور واقعی سنجیده شود (REM-2).
- [ ] ردیابی بسته: `dist/RELEASE-MANIFEST.md` ↔ SHA-256 ZIP ↔ کامیون HEAD.
- [ ] تصمیم رسمی مالک دربارهٔ RPO/RTO ثبت شود.
