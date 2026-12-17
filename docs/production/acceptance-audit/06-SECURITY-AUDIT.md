# ۰۶ — ممیزی امنیت (Security Audit — OWASP پایه) — M40

**کامیت:** `5a56204` · همهٔ probeها روی استک ایزولهٔ محلی (5173/8000، DB آزمایشی) · **بدون هیچ Secret/Key در این سند** · بدون هیچ تغییر کد.

## الف) نتایج probeهای دستی (۱۶ چک)

| # | چک | روش | نتیجه |
|---|---|---|---|
| ۱ | authz: شاگرد ← `GET /api/admin/analytics` | کوکی شاگرد + CSRF | ✅ **403** |
| ۲ | authz: شاگرد ← `GET /api/admin/payments` | همین‌طور | ✅ **403** |
| ۳ | authz: بدون ورود ← `GET /api/admin/readiness` | بدون کوکی | ✅ **401** |
| ۴ | authz: شاگرد ← `GET /api/admin/support` | کوکی شاگرد | ✅ **403** |
| ۵ | mass-assignment: `PUT /api/profile {"role":"admin"}` | کوکی شاگرد؛ سپس `GET /auth/me` | ✅ نقش `student` ماند |
| ۶ | CSRF: `POST /auth/logout` بدون توکن + `Origin: evil` | کوکی معتبر | ✅ **403** |
| ۷ | CSRF: `PUT /api/profile` **با** توکن معتبر + `Origin: evil` | همین‌طور | ✅ **403** (Origin allowlist فعال) |
| ۸ | SQLi در `search/suggestions?q=' OR 1=1--` | payload union/تزریق | ✅ JSON بی‌ضرر؛ جدول `users` سالم بعد از probe |
| ۹ | SQLi در `blog?search="; DROP TABLE users;--` | payload | ✅ 200 بدون خطا؛ جدول سالم |
| ۱۰ | افشای stack trace در JSON خراب | `POST /otp/request` با بدنهٔ خراب | ✅ `{"error":"…","code":"BAD_JSON"}` بدون stack |
| ۱۱ | جعل callback پرداخت | `POST /payments/callback/999999` بار جعلی | ✅ **404** (رد شد) |
| ۱۲ | IDOR پرداخت: کاربر۱ ← `GET /payments/1` | کوکی کاربر۱ | ✅ **404 «پرداخت پیدا نشد»** بدون افشا |
| ۱۳ | هدرهای امنیتی Next | `curl -sI /` | ⚠️ `nosniff` ✅ · `Referrer-Policy` ✅ · **CSP/X-Frame-Options/HSTS نبود** → B-40-05 |
| ۱۴ | XSS بازتابی (سطح API) | payload در query | ⚠️ JSON خام برمی‌گردد (B-40-06) |
| ۱۵ | XSS اجرا در DOM — `/faq` | پرکردن فیلد با `<img src=x onerror=alert(1)>` در کروم واقعی | ✅ بدون dialog/تگ/تزریق |
| ۱۶ | XSS اجرا در DOM — `/panel` (کاربر واردشده) | همین‌طور | ✅ بدون dialog/تگ/تزریق |

**۱۴ پاس + ۲ خلأ ثبت‌شده.**

## ب) کنترل‌های احراز هویت/نشست (بازبینی کد + رفتار آزمایش‌شده)
- `backend/src/modules/auth/security.js`:
  - `NIMKAT_SECRET` در production **اجباری و ≥۳۲ کاراکتر** (خط21: در غیر این صورت throw).
  - `COOKIE_SECURE=false` در production → **throw**؛ `SameSite=None/Partitioned` نیازمند Secure (خطوط22-24).
  - OTP: طول عمر ۱۲۰ ثانیه، cooldown ۶۰ ثانیه؛ هش HMAC-SHA256 با secret.
  - allowlist منشأ با `APP_ORIGINS`.
- رفتار آزمایش‌شده: ورود OTP پاس؛ logout ریشنشست؛ E2E «blocked cookies → پیام روشن به‌جای bounce بی‌نهایت» پاس.
- **devCode فقط غیرتولید** → در production بدون سرویس SMS ورود ممکن نیست (وابستگی Go-Live — `07`).

## ج) rate limiting
- پیش‌فرض از کد (`auth/index.js:56-79`): **هر IP: ۳۰ درخوات OTP · هر موبایل: ۵ · verify در production: ۶۰** (+cooldown 60s).
- در هارنس E2E عمداً `NIMKAT_OTP_IP_LIMIT=100000` (فقط با `NODE_ENV≠production` و فقط اگر >30 اعمال می‌شود — کد) تا باطری نخورد؛ **افشای صریح:** به‌همین‌دلیل 429 واقعی OTP در این نشست به‌صورت دستی مجدداً اندازه‌گیری **نشد**.
- جایگزین شاهد: تست E2E `zz-proxy-security` (۳ سناریو شامل «چرخش identity با XFF جعلی ممکن نیست») ✅ پاس + تست‌های unit بک‌اند 429 با `Retry-After` پاس.

## د) معماری پراکسی/کوکی
- پراکسی `app/api/[...path]`: allowlist هدرهای forwarded (کوکی، CSRF، ETagها، idempotency…) و allowlist هدرهای پاسخ؛ E2E پراکسی تأیید کرد: Origin غیرمجاز رد، `X-Forwarded-Host` client نادیده گرفته می‌شود.
- کوکی‌های E2E با trio مستندشده (`COOKIE_SECURE/SAME_SITE/PARTITIONED` + `TRUST_PROXY=1`) — طبق قرارداد m35 (هیچ پیکربندی چهارمی تکرار نشد).

## ه) سرفصل‌های OWASP — وضعیت در این مأموریت
| سرفصل | وضعیت |
|---|---|
| Broken Access Control | ✅ probeهای authz/IDOR/mass-assignment پاس (+۶۳ endpoint ادمین با requireRole از رفتار E2E) |
| Cryptographic Failure | ⚠️ جزئی: secret/HMAC/کلید بکاپ بررسی کد شد؛ بدون pentest عمیق/بررسی entropy عملی |
| Injection (SQL/NoSQL/LDAP) | ✅ probeهای SQLi پاس (parameterized — رفتار مشاهده‌شده) |
| Insecure Design | ⚠️ ثبت‌شده: FK نبودن (B-40-02)، contamination تست (B-40-04) |
| Security Misconfiguration | ⚠️ هدرهای CSP/HSTS محلی غایب (B-40-05)؛ secretهای production در کد نیست (فقط env — بازبینی: `.env.example` بدون Secret واقعی) |
| Vulnerable Components | ⚠️ بدون SCA/audit ابزار (وابستگی‌ها با `npm ci` قفل‌شده — lockfile وجود دارد؛ اسکن CVE **نشد**) → خلأ در `09` |
| Identification & Auth Failures | ✅ OTP/cooldown/rate پیش‌فرض/cookie policy + رفتار E2E |
| Software & Data Integrity | ✅ CSRF + idempotency + ledger صفر نامتوازن؛ ⚠️ FK (B-40-02) |
| Logging & Monitoring Failures | ⚠️ audit-log endpoint ادمین (`/admin/audit`) وجود دارد و E2E دارد؛ مانیتورینگ زنده خارج از دسترس |
| SSRF | ⚠️ بدون probe اختصاصی (وب‌هوک‌ها/پراکسی داخلی به سمت مقصد بیرونی در این مأموریت تست نشد) → خلأ |

## منابع/محدودیت‌های این ممیزی
- **انجام نشد (اعلام صریح):** pentest عمیق، فازیک/فاز2، اسکن آسیب‌پذیری وابستگی‌ها، تست session-fixation پیشرفته، تست CORS پیچیده، HSTS/CSP در سرور واقعی (L5–L6).
- هیچ پرداخت/ریفاند واقعی، SMS انبوه، Deploy یا تغییر Secret انجام **نشد**.
