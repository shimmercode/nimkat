# PRODUCTION-ENVIRONMENT — فهرست کامل متغیرهای محیطی

> منبع این فهرست، سورس واقعی (`backend/src/server.js`, `backend/src/db.js`, `frontend/next.config.ts` …) است — نه فرض.
> هیچ Secret واقعی اینجا نباید قرار گیرد. مقادیر نمونه فقط Placeholder هستند.

## ۱. Backend (`backend/.env`)

| متغیر | کاربرد | اجباری؟ | نمونهٔ غیرحساس | Restart؟ | سرویس خارجی |
|---|---|---|---|---|---|
| `NODE_ENV` | فعال‌سازی رفتار production (SMS fail-closed، OTP بدون devCode، درگاه فقط واقعی) | بله در prod | `production` | بله | — |
| `PORT` | پورت API | خیر (پیش‌فرض 8000) | `8000` | بله | — |
| `BIND_HOST` | آدرس bind | خیر | `0.0.0.0` | بله | — |
| `NIMKAT_DATA_DIR` | دایرکتوری داده (DB SQLite + فایل‌ها + کلید settings) | بله | `/var/lib/nimkat/data` | بله | — |
| `NIMKAT_SECRET` | هش توکن‌ها/OTP (حداقل ۳۲ نویسه) | بله | `openssl rand -hex 32` | بله | — |
| `NIMKAT_SETTINGS_KEY` | رمزنگاری secrets سرویس‌ها و IBAN (۳۲ بایت hex) | بله | `openssl rand -hex 32` | بله | — |
| `PUBLIC_SITE_URL` | نشانی عمومی برای callback پرداخت | بله در prod | `https://nimkat.ir` | بله | Zarinpal |
| `SITE_URL` | نشانی سایت در خروجی‌های عمومی | خیر | `https://nimkat.ir` | بله | — |
| `APP_ORIGINS` | فهرست Originهای مجاز (کاما) | بله | `https://nimkat.ir` | بله | — |
| `COOKIE_SECURE` | پرچم Secure کوکی‌ها | بله prod: true | `true` | بله | — |
| `COOKIE_SAME_SITE` | SameSite کوکی‌ها | بله | `none` (پشت proxy با دامنهٔ متفاوت) یا `lax` (هم‌دامنه) | بله | — |
| `COOKIE_PARTITIONED` | کوکی Partitioned برای iframe-embedding | خیر | `true` | بله | — |
| `TRUST_PROXY` | اعتماد به X-Forwarded-For (عدد = تعداد hop) | بله پشت proxy | `1` | بله | — |
| `NIMKAT_CLAMD_HOST` / `NIMKAT_CLAMD_PORT` | نشانی ClamAV برای اسکن فایل | اختیاری (پیش‌فرض 127.0.0.1:3310) | `127.0.0.1` / `3310` | بله | ClamAV |
| `OLLAMA_URL` | نشانی مدل میزبانی‌شدهٔ پشتیبانی | اختیاری | `http://127.0.0.1:11434` | بله | Ollama |
| `NIMKAT_OTP_MOBILE_LIMIT` / `NIMKAT_OTP_IP_LIMIT` | سطل OTP per-شماره/per-IP (پیش‌فرض 3/30 در ۱۵ دقیقه؛ 3/500 نمونهٔ staging) | خیر | `3` / `30` | بله | — |
| `CONTACT_RATE_LIMIT` | سطل فرم تماس (پیش‌فرض 5/۱۰دقیقه) | خیر | `5` | بله | — |
| `NIMKAT_STRICT_PRODUCTION` | با RENDER=true، اجبار به رفتار production واقعی | خیر | `true` | بله | — |
| `NIMKAT_AUTO_LISTEN` | فقط برای تست (تعلیق listen) | **در prod ست نکنید** | — | — | — |

## ۲. Frontend (`frontend/.env`)

| متغیر | کاربرد | اجباری؟ | نمونه | Restart/Rebuild؟ |
|---|---|---|---|---|
| `API_INTERNAL_URL` | نشانی داخلی API برای SSR و rewrites | بله | `http://127.0.0.1:8000` | Rebuild بله |
| `BACKEND_INTERNAL_PORT` | پورت مقصد rewrite‌ها | بله | `8000` | Rebuild بله |
| `NEXT_TELEMETRY_DISABLED=1` | قطع تله‌متری Next | پیشنهاد | `1` | Rebuild بله |

## ۳. کلیدهای Runtime سرویس‌ها (از پنل admin — نه از env)

این سرویس‌ها پس از بوت از **پنل مدیریت → Integrations** (`PUT /api/admin/integrations/:service`) با Secret رمزنگاری‌شده در DB تنظیم می‌شوند؛ مقدارشان هرگز در env یا لاگ نمی‌آید:

| سرویس | Secret | فیلد دیگر | سرویس خارجی واقعی |
|---|---|---|---|
| `sms` | `apiKey` | `template` (الگوی کاوه‌نگار) | Kavenegar |
| `payment` | `merchantId` | `sandbox:true/false` | Zarinpal |
| `classroom` | `apiKey`, `webhookSecret` (≥۳۲ نویسه) | `domain` | Skyroom |
| `materials` | — (فقط enabled) | `budgetMb`, `perOwnerMb` | ClamAV (via env host/port) |
| `support` | — | `engine: knowledge|ollama`, `model` | Ollama |
| `shop`, `friendly`, `scheduling` | — | پارامترهای کسب‌وکاری | — |

**قاعدهٔ fail-closed:** هیچ‌کدام از این سرویس‌ها بدون `enabled=true` + secret کامل فعال نمی‌شوند (422)، و هر مسیر وابسته با 503 صریح رد می‌شود — Mock محسوب نمی‌شود و موفقیت جعلی نمی‌دهد.

## ۴. الزامات امنیتی Production

- HTTPS فقط در reverse proxy (nginx/Caddy) با HSTS؛ API خودش `X-Content-Type-Options` و `Referrer-Policy` را می‌دهد؛ CSP/frame-ancestors را proxy ست کند (این سند آن را ادعا نمی‌کند).
- `TRUST_PROXY` باید دقیقاً تعداد hopهای واقعی باشد (عدد) — جعل XFF با تست `zz-proxy-security` پوشش داده شده.
- Log rotation: لاگ systemd/journald با `SystemMaxUse=200M` (الگو در GO-LIVE §۲).
- محدودیت بدنه: JSON 256KB و آپلود تصویر 5MB در کد؛ `client_max_body_size 6m` در nginx.
- Backup رمزنگاری‌شده با `NIMKAT_BACKUP_KEY` (۶۴ hex) — فقط روی سرور تولید و در محل امن نگه‌داری شود.
