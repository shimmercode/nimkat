# متغیرهای محیطی ضروری — Nimkat `v1.10.0-rc.1`

منبع: اسکن واقعی `process.env` در `backend/src` و `frontend/src|scripts` + `.env.example`ها. مقادیر پیش‌فرض از کد استخراج شده است.

## بک‌اند (`backend/`)

| متغیر | الزام | مقادیر مجاز/قالب | توضیح و مسیر خطا |
|---|---|---|---|
| `NODE_ENV` | ضروری در prod | `development` / `production` | در production: کلیدها اجباری، بدون `devCode`، سخت‌گیری کوکی‌ها |
| `PORT` | اختیاری | عدد | پیش‌فرض `8000` |
| `BIND_HOST` | اختیاری | host | پیش‌فرض `0.0.0.0` |
| `NIMKAT_SECRET` | **ضروری در prod** | رشته ≥ ۳۲ کاراکتر، تصادفی | کلید HMAC نشست/کوکی؛ کمتر از ۳۲ → **بوت نشد با خطا** |
| `NIMKAT_SETTINGS_KEY` | **ضروری در prod** | دقیقاً ۶۴ کاراکتر hex | کلید AES-256-GCM تنظیمات سرویس؛ نامعتبر/ناموجود در prod → **بوت نشد**؛ جدا پشتیبان‌گیری شود (از دست رفتن آن، تنظیمات رمزشده را غیرقابل خواندن می‌کند) |
| `NIMKAT_DATA_DIR` | اختیاری | مسیر مطلق | پوشهٔ SQLite (`nimkat.db` + WAL)؛ پیش‌فرض پوشهٔ data بک‌اند؛ روی دیسک پایدار باشد |
| `APP_ORIGINS` | ضروری در prod | لیست با کاما، مبدأ دقیق، بدون wildcard | مرجع مجاز CORS؛ POST با Origin خارج از فهرست → 403 |
| `TRUST_PROXY` | **=1 (اجباری در معماری embedded؛ start-render خودکار ست می‌کند؛ برای بک‌اند مستقل صریحاً تنظیم شود)** | `1` / `loopback` / CIDR | تعداد hop مورد اعتماد از سرور. **هشدار S8-UX-020:** عدد باید معتبر باشد — رشتهٔ `'1'` در Express 5 به‌عنوان subnet تفسیر و نادیده گرفته می‌شد (coercion عددی اضافه شد)؛ `true` ممنوع است (اعتماد به چپ‌ترین XFF قابل‌جعل). مقدار درست = دقیقاً یک hop (پراکسی Next روی loopback)؛ هویت per-IP لیمترها = ورودی append‌شده توسط edge (Render/Nginx) |
| `PUBLIC_SITE_URL` | ضروری برای پرداخت | مبدأ HTTPS بدون مسیر | مبنای callback پرداخت |
| `COOKIE_SECURE` | prod: true | true/false | بدون true، کوکی‌های Secure ارسال نمی‌شوند (ورود تحت HTTPS خراب می‌شود) |
| `COOKIE_SAME_SITE` | اختیاری | none/lax | `none` فقط برای iframe cross-site |
| `COOKIE_PARTITIONED` | اختیاری | true/false | CHIPS برای iframe embedding |
| `NIMKAT_STRICT_PRODUCTION` | اختیاری | true | سخت‌گیری اضافهٔ تنظیمات prod |
| `NIMKAT_OTP_IP_LIMIT` | dev/test | عدد | اگر > 30 باشد در محیط non-production حالت E2E فعال می‌شود (`devCode` + سقف بالا). در production بی‌اثر |
| `CONTACT_RATE_LIMIT` | اختیاری | عدد (پیش‌فرض 5) | سقف فرم تماس در پنجرهٔ ۱۰ دقیقه‌ای برای هر IP |
| `NIMKAT_CLAMD_HOST` / `NIMKAT_CLAMD_PORT` | اختیاری | host / عدد (پیش‌فرض 127.0.0.1:3310) | ClamAV INSTREAM؛ **نبود/خطا/پاسخ ناقص → آپلود 503 fail-closed**؛ پورت را از اینترنت عمومی دور نگه دارید |
| `OLLAMA_URL` | اختیاری | URL (پیش‌فرض 127.0.0.1:11434) | دستیار پشتیبانی؛ نبود → مسیر خودکار غیرفعال، ارجاع به کارشناس |
| `NIMKAT_AUTO_LISTEN` | اختیاری | `false` | فقط برای تست (عدد گوش‌دادن خودکار) |
| `RENDER*` | محیط Render | — | شناسهٔ خودکار پلتفرم؛ تغییر دستی لازم ندارد |

**پیامک OTP:** آداپتور واقعی باید در ماژول auth سیم‌کشی شود؛ در production بدون آن: `503 SMS_UNAVAILABLE`. هیچ mock در production وجود ندارد.

**درگاه پرداخت:** تا پیکربندی مدیر، حالت `local_dev` (mock) فقط در non-production؛ production بدون پیکربندی → `unconfigured` (پرداخت فعال نمی‌شود).

## فرانت (`frontend/`)

| متغیر | الزام | مقادیر مجاز/قالب | توضیح |
|---|---|---|---|
| `API_INTERNAL_URL` | ضروری (سرور) | `http://127.0.0.1:8000` یا دامنهٔ API | مسیر پروکسی `/api/*` و SSR؛ هرگز به مرورگر کاربر نمی‌رسد |
| `BACKEND_INTERNAL_PORT` | اختیاری | عدد (پیش‌فرض 8000) | جایگزین ساخت مبدأ داخلی |
| `SITE_URL` | ضروری برای sitemap/SEO | مبدأ HTTPS | تولید URLهای sitemap/og؛ خالی → sitemap خالی (نه خراب) |
| `NODE_ENV` | prod | production | — |
| `PORT` | اختیاری | عدد (پیش‌فرض 3000؛ استقرار ما 5173) | — |
| `NIMKAT_PREVIEW_MODE` | اختیاری | `true` | فقط پیش‌نمایش محلی |
| `NIMKAT_STRICT_PRODUCTION` | اختیاری | true | سخت‌گیری مشترک |
| `MIRROR_PORT` | اختیاری | عدد (پیش‌فرض 3000) | فقط اسکریپت `start-web` |
| `NEXT_TELEMETRY_DISABLED` | پیشنهادی | 1 | — |

## ترکیب تأییدشدهٔ تست‌های E2E (iframe-friendly)

```
COOKIE_SAME_SITE=none COOKIE_SECURE=true COOKIE_PARTITIONED=true
NIMKAT_OTP_IP_LIMIT=500   # فقط non-production
```

> تغییر هیچ‌کدام در Render/محیط واقعی **بدون مجوز مالک** انجام نمی‌شود؛ این سند فقط برای آماده‌سازی است.
