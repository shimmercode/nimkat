# EXTERNAL-SERVICES-SETUP — راه‌اندازی سرویس‌های خارجی

> قاعدهٔ کلی پلتفرم: هر سرویس تا وقتی مالک آن را تنظیم نکرده **غیرفعال و fail-closed** است (503 صریح) — هیچ Mockی به‌جای سرویس واقعی جواب «موفق» نمی‌دهد. این ادعاها با تست‌های خود پروژه (`zz-bx-group`, `ai-provider-faults`, `transient-db-and-body-errors`) ثابت شده‌اند.

## ۱. SMS / OTP — Kavenegar (الزامی برای ورود در production)

- **وضعیت Adapter:** واقعی — `POST https://api.kavenegar.com/v1/<apiKey>/verify/lookup.json` با receptor/token/template (`backend/src/settings/providers.js`).
- **نبود سرویس:** production + غیرفعال → ورود با `503 «سرویس پیامک فعال نیست.»` رد می‌شود؛ خارج از production کد dev با devCode نمایش داده می‌شود (برای staging فقط).
- **تنظیم (کار مالک):** حساب کاوه‌نگار → دریافت **API Key** → پنل admin → Integrations → پیامک: `enabled=true`، ثبت `apiKey`، ثبت `template` (نام الگوی تاییدشدهٔ کاوه‌نگار برای کد OTP).
- **سقف‌ها:** ۳ درخواست OTP در ۱۵ دقیقه per-شماره، ۳۰ per-IP (env: `NIMKAT_OTP_IP_LIMIT`).
- **بررسی فعال‌بودن:** ورود واقعی یک شمارهٔ موبایل → رسیدن SMS → verify موفق → کوکی نشست.
- **متغیر env:** هیچ — apiKey فقط در DB رمزنگاری‌شده.

## ۲. درگاه پرداخت — Zarinpal (الزامی برای فروش واقعی)

- **Adapter واقعی:** `payment/request.json` + `payment/verify.json` با `merchant_id`؛ callback: `PUBLIC_SITE_URL/api/payments/callback/:id`؛ timeout ۱۰ ثانیه؛ خطاها = 503 با پیام صریح «هیچ مبلغی کسر نشد».
- **ضد تکرار:** verify فقط با `authority`؛ کد 100/101 (موفق/قبلاً تأییدشده) پذیرفته می‌شود؛ callback تکراری نتیجهٔ موفقیت جعلی نمی‌سازد؛ عدم تطابق مبلغ/شناسه رد می‌شود (تست‌های B-X).
- **رفتار پرداخت ناموفق:** booking بدون journal مالی؛ ledger append-only است و تراکنش نیمه‌تمام ثبت نمی‌شود.
- **تنظیم (کار مالک):** مرچنت واقعی Zarinpal → پنل admin → Integrations → درگاه: `enabled=true`، ثبت `merchantId`، `sandbox=false`، و ست کردن `PUBLIC_SITE_URL` به دامنهٔ واقعی (callback باید از دامنهٔ رجیسترشده در Zarinpal باشد).
- **هشدار:** sandbox=true فقط برای تست sandbox خودِ زرین‌پال است و فروش واقعی نمی‌کند.

## ۳. ClamAV — اسکن فایل‌های آموزشی (اختیاری ولی الزامیِ بخش آپلود جزوه)

- **Adapter واقعی:** سوکت INSTREAM به `NIMKAT_CLAMD_HOST:PORT` (پیش‌فرض 127.0.0.1:3310)، timeout ۱۰s، سقف ۵۱۲KB per-file.
- **Fail-Closed:** بدون clamd پاسخ‌گو → آپلود با `503 «سرویس بررسی امنیتی فایل در دسترس نیست؛ فایل منتشر نشد.»` — هرگز ذخیرهٔ بدون اسکن (تست B-S14/1).
- **تنظیم سرور (کار مالک):** `apt install clamav clamav-daemon && systemctl enable --now clamav-daemon` و سپس پنل admin → Integrations → فایل‌های آموزشی: `enabled=true`.
- **بررسی:** آپلود یک PNG آزمایشی → انتشار موفق؛ آپلود `EICAR` نمونه → رد با 422.

## ۴. Skyroom — کلاس آنلاین (اختیاری)

- **Adapter واقعی:** `POST https://api.skyroom.online/skyroom/api/<apiKey>`؛ validation سخت: نشانی ورود باید https و در دامنهٔ skyroom.online باشد؛ webhook حضور با `webhookSecret` ≥۳۲ نویسه.
- **نبود سرویس:** 503 «سرویس کلاس هنوز توسط مدیر فعال نشده است.»
- **تنظیم (کار مالک):** حساب Skyroom + دامنه → پنل admin → کلاس آنلاین: `apiKey`، `domain`، `webhookSecret`.
- **تفاوت Mock/واقعی:** Mockی وجود ندارد؛ تا تنظیم نشود هیچ دکمهٔ ورود کلاس عملیاتی نیست.

## ۵. سایر وابستگی‌ها

| سرویس | وضعیت | نیاز مالک | نبودش چه می‌کند |
|---|---|---|---|
| ایمیل (SMTP) | **Adapter وجود ندارد** — هیچ کد SMTP در repo نیست | — | هیچ قابلیتی متوقف نمی‌شود؛ اعلان‌ها درون‌برنامه‌ای‌اند |
| AI Provider (Ollama) | Adapter واقعی، پیش‌فرض `engine: knowledge` (پاسخ از مقالات راهنما) | نصب اختیاری Ollama روی خود سرور + پنل admin | دستیار با KB محلی پاسخ می‌دهد؛ هیچ سرویس ابری پردار به repo وصل نیست |
| Object Storage | نیست — فایل‌ها روی دیسک محلی (`NIMKAT_DATA_DIR`)، بودجهٔ 128MB editor media + 512KB per-file | — | نیازی نیست |
| Redis / CDN / مانیتورینگ خارجی | **هیچ‌کدام استفاده نمی‌شوند** (صفر درخواست external در audit) | — | — |
| اعلان‌ها | درون‌برنامه‌ای (SSE + جدول notifications) | — | — |

## ۶. چک‌لیست نهایی اتصال‌ها (پس از تنظیم مالک)

1. ورود موفق با SMS واقعی.
2. یک booking با درگاه sandbox=false → به صفحهٔ زرین‌پال می‌رود و callback معتبر برمی‌گردد.
3. آپلود فایل با clamd فعال → 201 و انتشار.
4. ساخت کلاس Skyroom → لینک ورود https معتبر.
5. `GET /api/admin/integrations` → همهٔ سرویس‌های فعال `enabled:true` با `credentialsConfigured:true`.
