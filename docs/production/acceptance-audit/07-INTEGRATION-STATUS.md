# ۰۷ — وضعیت سرویس‌های خارجی و یکپارچگی‌ها (Integration Status) — M40

**کامیت:** `5a56204` · **قانون سند:** هیچ Secret/Key/MerchantID/آدرس شخصی در این سند نیست — فقط «تنظیم‌شده/نشده».
**مبنای حقیقت:** `backend/src/modules/settings/store.js` (تعریف‌ها)، `providers.js` (ارائه‌دهندگان)، ماژول‌های مصرف‌کننده + رفتار آزمایش‌شده.

## جدول کامل (ستون‌های مصوب: کد/تنظیمات/اتصال/تست/Go-Live)

| سرویس | کد | تنظیمات (پیش‌فرض نصب) | Secret/اتصال | تست واقعی این مأموریت | Go-Live |
|---|---|---|---|---|---|
| **Kavenegar — پیامک/OTP** | ✅ `providers.js` (`provider:'kavenegar'`) + `auth` | سرویس `sms`: **غیرفعال**، قالب خالی | `apiKey`: **ثبت‌نشده** (`configured:false`) | ❌ بدون کلید و بدون SMS واقعی (ارسال واقعی طبق مأموریت ممنوع بود) | ❌ **مسدود** — بدون کلید+قالب، ورود production شدنی نیست (`devCode` فقط غیرتولید) |
| **Zarinpal — درگاه پرداخت** | ✅ `payments` + `providers` | سرویس `payment`: **غیرفعال**، `provider:zarinpal`، `sandbox:true` | `merchantId`: **ثبت‌نشده**؛ فعال‌سازی بدون کلید → 422 | ⚠️ مسیر `local_dev` غیرتولید (version=0) در باطری E2E کار کرد؛ سناریوی **fail-closed (503 صریح)** با تست E2E اثبات شد؛ پرداخت/ریفاند واقعی انجام **نشد** | ❌ **مسدود** — نیازمند MerchantId + فعال‌سازی در production؛ تا آن‌ زمان `unconfigured → 503` |
| **ClamAV — اسکن فایل** | ✅ `education/materials.js` (INSTREAM، fail-closed) | سرویس `materials`: **غیرفعال**؛ `NIMKAT_CLAMD_HOST=127.0.0.1`، `PORT=3310` | بدون Secret (محلی)؛ daemon باید نصب/متصل شود | ⚠️ کد fail-closed بازبینی شد (بدون clamd → 503 صریح)؛ **اتصال واقعی تست نشد** (clamd در دسترس نبود) | ❌ **مسدود** — نیازمند نصب/فعال‌سازی clamav |
| **Skyroom — کلاس آنلاین** | ✅ `classroom` + `settings` | سرویس `classroom`: **غیرفعال**، `provider:skyroom`، `domain:''` | `apiKey` + `webhookSecret`: **ثبت‌نشده** | ❌ بدون اتصال/کلید (تست واقعی نشد — join کلاس فقط به‌صورت رفتار خشک/واکنشfail در کد) | ❌ **مسدود** — نیازمند domain+کلید |
| **Ollama — دستیار پشتیبانی** | ✅ `support/answer.js` (`engine==='ollama'`) | سرویس `support`: **فعال**، `engine:'knowledge'` (داخلی)، `model:'qwen2.5:7b'` برای حالت ollama | بدون Secret؛ میزبان Ollama باید جدا نصب شود | ✅ موتور **knowledge داخلی**: E2E پشتیبانی (guest→escalate→ادمین→دانش) پاس · ❌ موتور **ollama واقعی تست نشد** | ⚠️ **دانش داخلی آماده است**؛ ollama تأییدنشده (اختیاری) |
| **فروشگاه (internal)** | ✅ | سرویس `shop`: پیش‌فرض غیرفعال/در اجرا `enabled:true` (تست commerce) | — | ✅ E2E checkout/موجودی/سفارش/آدرس پاس | ✅ داخلی — آماده |
| **پرداخت مستقل دوستانه (internal)** | ✅ | `friendly`: پیش‌فرض غیرفعال، `holdMinutes:15` | — | ✅ E2E `remaining-flows` + `friendly` flows پاس | ✅ داخلی — آماده |
| **برنامه‌ریزی/رفت‌وآمد** | ✅ | `scheduling`: بدون Secret، بافر ۳۰ دقیقه | — | ✅ E2E پیشنهاد/پاسخ زمان‌بندی پاس | ✅ داخلی — آماده |

## رفتار قطع سرویس (Fail-Closed) — بررسی‌شده
| سرویس | رفتار هنگام قطع/بدون تنظیم | شاهد |
|---|---|---|
| پرداخت | **503 صریح، هرگز موفقیت جعلی** | E2E `zzz-bx-gateway-failclosed` ✅ + لاگ `SERVICE_NOT_CONFIGURED` در اجرای تشخیصی |
| اسکن ClamAV | 503 با پیام فارسی صریح («اسکنر فعال نیست»/«در دسترس نیست») | کد `materials.js:7` (fail-closed هر دو شاخه) |
| SMS | بدون کلید: ارسال ناممکن؛ OTP production شدنی نیست | کد auth + تنظیمات `sms` |
| موتور Ollama | خطای دسترسی → پشتیبانی از موتور knowledge/پیام خطا (بازبینی کد) | `answer.js:7` — رفتار واقعی تست **نشد** |

## جزئیات فنی بدون افشای Secret
- ذخیرهٔ Secretها: رمزنگاری‌شده در DB (`secrets_enc` با کلید جدا از `settings.key`)؛ `/admin/integrations` فقط `configured: boolean` برمی‌گرداند — **هیچ Secret در پاسخ API یا این سند نیست** (تأییدشده در اسکرین‌شات `admin-integrations-1366.png`: «کلید API · ثبت‌نشده»).
- ارائه‌دهندهٔ `local_dev`: فقط `NODE_ENV≠production && version===0` — **در production هرگز** (`providers.js:66`).
- پرداخت live در production قبل از فعال‌سازی: `unconfigured` → 503 (observed in code + diagnostics).

## کارهای باقی‌ماندهٔ Go-Live (بدون انجام در M40 — Deploy/تغییر Secret ممنوع)
1. ثبت کلید Kavenegar + قالب OTP و فعال‌سازی `sms` (پیش‌نیاز ورود production).
2. ثبت MerchantId زرین‌پال + `enabled:true` + آزمایش sandbox/پرداخت آزمایشی واقعی سپس live.
3. نصب/فعال‌سازی clamav محلی برای اسکن فایل‌ها.
4. Skyroom: دامنه + کلید + webhook.
5. (اختیاری) نصب Ollama و `engine:'ollama'` در صورت نیاز.
6. راستی‌آزمایی هر۵ مورد بالا روی سرور مقصد پس از Deploy.
