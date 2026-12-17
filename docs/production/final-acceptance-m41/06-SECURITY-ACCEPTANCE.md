# 06 — پذیرش امنیت (M41)

**مبنای:** `36b0f78` · **قاعدهٔ صدقت:** دقیقاً مشخص است کجا **آزمایش اجرا شده** و کجا **فقط بازبینی کد** است. **هیچ ادعای «امنیت کامل» یا «تأیید OWASP» نمی‌شود.**

## بخش الف — آزمایش‌های اجرایی در M41

| # | آزمایش | روش | نتیجه | شاهد |
|---|---|---|---|---|
| S1 | کنترل دسترسی ۳ نقشی روی ۲۱۸ مسیر | sweep ۶۴۸ probe (anon/student/admin) | anon فقط 18×200 سلامت/عمومی؛ student صفر 200 روی مسیر admin؛ 403های نقش مقابل درست | `m41-api-sweep.json` |
| S2 | محافظت بدون توکن/توکن نامعتبر | sweep 401ها (anon183) + threads 401 | درست؛ «گفتگو منقضی شده» برای توکن نامعتبر | 03 |
| S3 | شناسهٔ دیگران (IDOR) | sweep: مسیرهای `:id` با persona نامناظر + unitهای ownership | بدون 200 غیرمجاز؛ 403/404 | 03; run1 unit |
| S4 | نرخ‌محدودی (brute force) | `POST /api/support/guest/start` تکراری → **429** در هر ۳ persona؛ OTP cooldown در unit+walk | **کارا** | sweep |
| S5 | conflict/تکرار/هم‌زمان | `club/spin` cooldown 409 · `club/config` قفل نسخه 409 · E2E رزرو هم‌زمان (S1) · replay پرداخت (B1/B2) | درست | sweep; run1 |
| S6 | ورودی ناقص/نوع نامعتبر | sweep 400ها (6/28/53) + unitهای validation | درست | 03 |
| S7 | XSS — بازتاب ورودی‌های متنی | پروب مرورگری با payload `<img src=x onerror=…>` روی: جستجوی سراسری، جستجوی وبلاگ (`form.journal-search`)، فرم تماس، شروع گفتگوی پشتیبانی | **۴/۴ بدون تزریق:** `window.__xss` نداشته، `img[src=x]` ساخته نشده، payload فقط به‌صورت متن خنثی (`inert`) در DOM، **صفر dialog** | شات `xss-blog-search-probe.png` + لاگ پروب |
| S8 | Path traversal | ۴ URL رمزگذاری‌شده (`..%2f`) روی materials/fonts/_next/editor-media | **۴×404** — هیچ فایلی سرو نشد | لاگ M41 |
| S9 | بارگذاری فایل | استودنت → **403** (authz اول)؛ ادمین با PNG 9MB / exe / PNG خراب محتوایی → **400 «تصویر PNG، JPEG یا WebP لازم است»** (اعتبارسنجی محتوایی زنده)؛ سقف 5MB/8MB در unit (`oversize`) | درست | لاگ M41; unit |
| S10 | دانلود محافظت‌شده | کد: `allowed()` مالکیت + `nosniff` + `CSP: default-src 'none'; sandbox` روی پاسخ فایل (بازبینی کد) + E2E مالکیت | اجرا: unit/E2E · جزئیات هدر: **بازبینی کد** | materials.js:34; run1 |
| S11 | نشت Secret در لاگ | grep پراکندگی `console.*` نزدیک apiKey/secret/token در `backend/src` | **صفر مورد مشکوک**؛ خروجی stdout سرور هم در طول مأموریت پاک بود | لاگ M41 |
| S12 | پاسخ 5xx و stack trace | ۶۴۸ probe: **صفر 5xx غیرمنتظره**؛ 503ها همه fail-closed تعریف‌شده | بدون نشت پشته | 03 |
| S13 | CORS | probe Origin مخرب در M40 → 403 (پابرجا) + اجرای E2E همین نشست | درست | M40+run1 |
| S14 | امنیت نشست/کوکی | trio + `TRUST_PROXY=1` + refresh-rotate (بعد از هر fetch باید jar ذخیره شود — خودِ rotate شاهد است) + logout-all در unit | درست | E2E contract; sweep |
| S15 | Backup رمزنگاری‌شده | `backup.js` با کلید 64-hex: تولید + **restore روی دایرکتوری جدید** + `integrity_check=ok` + تطابق ردیف‌ها | **PASS زنده** | `/tmp/m41-bak/` |
| S16 | تست مخرب روی DB واقعی | **انجام نشد (عمد)** — همهٔ probeهای مخرب/تغییر state فقط روی `/tmp/m41-data` | رعایت محدودیت | — |

## بخش ب — فقط بازبینی کد (آزمایش نشده)

| موضوع | چه دیده شد | چه تست نشد |
|---|---|---|
| اعتبارسنجی نوشتن‌ها (booking/quote/wallet/occurrence) | اعتبارسنجی در مسیرها + پروب‌های سطحی (quote/booking/wallet با شناسهٔ ناموجود → 4xx) | همهٔ شاخه‌های خطای خطا صرفاً unit است؛ fuzz انجام نشد |
| هدرهای امنیتی سرور نهایی | قالب nginx دارد: nosniff/XFO/referrer؛ پلان Ubuntu دارد HSTS | **اجرا روی nginx واقعی = BLOCKED** (binary موجود نیست) |
| CSP سراسری | **وجود ندارد** (B-41-02) | — |
| رمزنگاری secretها (`secrets_enc`) | الگوی AES در store + نمونهٔ `secrets_enc` در DB | کلیت رمزنگاری در unitهای settings |
| کلید جلسه هش‌شده (`access_hash`) | هش در DB، توکن در کوکی (کد) | تست نشت کامل انجام نشد (نیاز به تغییر state) |
| سقف‌ها/limits (OTP IP limit، هزینه) | کد + unit | در محیط production با مقدار واقعی متفاوت |

## بخش ج — موارد BLOCKED از نظر امنیت

1. **پرداخت واقعی / callback واقعی Zarinpal** — بدون merchantId و بدون مجوز هزینه → NOT TESTED.
2. **ارسال واقعی OTP** — بدون Kavenegar واقعی → مسیر devCode تست شد؛ مسیر SMS واقعی NOT TESTED.
3. **اتصال واقعی ClamAV/Skyroom/Ollama** — بدون سرویس/credential → فقط fail-closed بودن تست شد.
4. **پنجرهٔ حملهٔ سرور واقعی** (TLS/certbot/ufw/nginx rate-limit) — سرور واقعی در دسترس نیست → `09`.

## جمع

- **اجرا شده (M41):** S1–S16 با شاهد فایل/لاگ.
- **فقط کد:** جدول بخش ب.
- **BLOCKED:** بخش ج.
- **ادعای امنیتی فراتر از این موارد (مثلاً «تأیید OWASP») مطرح نمی‌شود.**
