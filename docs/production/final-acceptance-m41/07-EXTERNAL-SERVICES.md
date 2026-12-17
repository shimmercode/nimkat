# 07 — سرویس‌های خارجی (M41)

**مبنای:** `36b0f78` · برای هر سرویس **۴ وضعیت مستقل**: **کد** (پیاده‌سازی) · **تنظیم** (config/credential در محیط تست) · **اتصال** (رسیدن واقعی به سرویس) · **تست** (آزمایش عملی). **هیچ اتصال هزینه‌دار/واقعی در M41 انجام نشد.**

## جمع‌کل

| سرویس | کد | تنظیم (محیط تست M41) | اتصال | تست | وضعیت کلی |
|---|---|---|---|---|---|
| **Kavenegar (پیامک)** | ✅ `settings/providers.js`, `store.js` | ❌ `enabled:false`، `apiKey.configured:false` | ❌ BLOCKED (بدون credential) | ⚠️ مسیر OTP با **devCode** زنده تست شد؛ مسیر SMS واقعی NOT TESTED | **BLOCKED برای Go-Live** |
| **Zarinpal (پرداخت)** | ✅ `payments/index.js`, `providers.js` | ❌ `enabled:false` (بعد از تست fail-closed)، `merchantId.configured:false` | ❌ BLOCKED | ✅ جریان mock/کنترل‌شدهٔ B1&B2 سبز؛ **پرداخت واقعی NOT TESTED** | **BLOCKED برای Go-Live** |
| **ClamAV (اسکن فایل)** | ✅ `education/materials.js` | ❌ `enabled:false` (اسکنر محلی نصب نیست) | ❌ BLOCKED | ✅ **fail-closed زنده**: بدون اسکنر → 503 صریح (E2E S14 سبز در run1) | **BLOCKED (رفع یا پذیرش صریح)** |
| **Skyroom (کلاس آنلاین)** | ✅ `classroom/index.js` | ❌ `enabled:false`، `apiKey/webhookSecret.configured:false` | ❌ BLOCKED | ✅ E2E X2 سبز: پنجرهٔ پیوست قبل از provider، اعتبارسنجی پیکربندی، disable صریح | **BLOCKED برای کلاس آنلاین** |
| **Ollama (پاسخ هوشمند پشتیبانی)** | ✅ `support/answer.js` (engine=ollama با try/فالت‌ها)، `Integrations.jsx` | ⚠️ `support.enabled:true` (پیش‌فرض) اما endpoint مدل محلی در sandbox نیست | ❌ BLOCKED (سرویس مدل محلی نیست) | ✅ `backend/tests/ai-provider-faults.test.js` = **رفتار خطای ارائه‌دهنده پوشش unit** | **کد/تست سالم؛ اتصال NOT TESTED** |

## جزئیات و شواهد

### Kavenegar
- **کد:** template/secret در `settings` + ارسال در مسیر OTP.
- **تنظیم:** `GET /api/admin/integrations` → `sms: {enabled:false, provider:"kavenegar", secrets.apiKey.configured:false}`.
- **تست انجام‌شده:** کل جریان OTP با `devCode` (walk/sweep/unit/E2E) — ده‌ها بار در همین نشست.
- **تست نشده:** ارسال SMS واقعی، template واقعی، اعتبار شمارهٔ مجاز (هزینه/credential → بدون مجوز).
- **شرط Go-Live:** apiKey + template + یک OTP واقعیِ تستی.

### Zarinpal
- **کد:** intent/verify/callback/fail-closed در `payments/index.js` (+ تست‌های unit پرداخت).
- **تنظیم:** `payment: {enabled:false, provider:"zarinpal", secrets.merchantId.configured:false}` (محلی هم merchant واقعی نداشت؛ `local_dev` فقط برای dev).
- **تست انجام‌شده:** E2E **B1&B2** (شارژ کنترل‌شده، دفترخانه، **replay callback رد می‌شود**، لغو پرداخت) در run1 **سبز**؛ زنده: بدون merchant → 422؛ بعد از disable → 503 صریح در API و رزرو.
- **تست نشده:** تراکنش واقعی sandbox/production، وب‌هوک واقعی، Refund واقعی (بدون مجوز/هزینه).
- **شرط Go-Live:** merchantId + یک تراکنش آزمایشی واقعی.

### ClamAV
- **کد:** `materials.js` — بدون اسکنر زنده، بارگذاری نباید سکوت‌کند.
- **تست انجام‌شده:** E2E **S14** = «503 صریح، هرگز موفقیت ساختگی» در run1 سبز؛ `config.enabled:false`.
- **شرط Go-Live:** نصب کلنت ClamAV روی سرور **یا** پذیرش رسمی اینکه بارگذاری فایل تا آن زمان 503 است.

### Skyroom
- **کد:** `classroom/index.js` — پنجرهٔ پیوست + اعتبارسنجی config.
- **تست انجام‌شده:** E2E **X2** سبز (پیوست قبل از provider رد می‌شود؛ config نامعتبر صریح؛ disable صریح).
- **تست نشده:** ایجاد اتاق واقعی/اتصال واقعی (credential + احتمال هزینه).

### Ollama
- **کد:** `answer.js` با `engine==='ollama'` و مدیریت خطا؛ تنظیم از Integrations.
- **تست انجام‌شده:** `ai-provider-faults.test.js` (خطای ارائه‌دهنده) — سبز در unit M41.
- **تست نشده:** پاسخ واقعی مدل محلی (سرویس مدل در sandbox نیست).

## قاعدهٔ صداقت

- «کد سالم» ≠ «سرویس کار می‌کند»؛ «تست fail-closed سبز» ≠ «اتصال برقرار».
- هیچ Secret/کلیدی در این سند نیست.
- وضعیت نهایی هر سرویس پس از Deploy واقعی باید دوباره با **یک** smoke واقعی (بدون هزینهٔ معنادار) تأیید شود — بند مربوطه در `10`.
