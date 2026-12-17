# 01 — Git & Test Baseline (M42)

- **تاریخ اجرا:** 2026-12-17 (UTC) · **شاخه:** `arena/a0252607-nimkat`
- **Commit پایه (قبل از هر تغییر):** `af36cf90b86240837576abe924c400233b807e83` (= origin، تساوی اثبات‌شده با `git diff af36cf9..HEAD` خالی و `git status` تمیز)
- **محیط:** Local sandbox — **Local ≠ سرور Render واقعی** (بدون Nginx/SSL/سرویس‌های خارجی).

## B-M42-01 — وضعیت Git در شروع

| فیلد | مقدار |
|---|---|
| Test ID | B-M42-01 |
| محیط | local git |
| Commit | af36cf9 (HEAD = origin) |
| دادهٔ اولیه | tree تمیز، صفر تغییر پس از M41 |
| مراحل | `git status` · `git diff af36cf9..HEAD` · `git log -1` |
| Expected | tree تمیز؛ diff خالی |
| Actual | فقط `?? docs/.../final-product-acceptance-m42/` (مسیر ساخته‌شدهٔ M42)؛ diff خالی |
| وضعیت | **PASS** |
| مدرک | همین سند + خروجی git |
| شدت | — |
| بازتولید | `git status --short` |
| پیامد کاربر | اطمینان از عدم تغییر محصول |
| پیشنهاد | — |

## B-M42-02 — Release ZIP قبل/بعد (اثبات صفر تغییر محصولی)

| فیلد | مقدار |
|---|---|
| Test ID | B-M42-02 |
| محیط | local |
| Commit | af36cf9 |
| مراحل | `sha256sum dist/nimkat-release-3fb4fe5.zip` قبل از ممیزی و بعد از کل آزمون‌ها |
| Expected | SHA-256 یکسان |
| Actual | **قبل = بعد = `7c0f8229ce424c5ae8a39250b03d1e0d5699899fcf12801dc6a4ef106e525409`** |
| وضعیت | **PASS** |
| مدرک | خروجی sha256sum (در commit پایانی دوباره تأیید شد) |
| شدت | — |
| بازتولید | `sha256sum dist/nimkat-release-3fb4fe5.zip` |
| پیامد کاربر | ممیزی هیچ باینری/فایل Release را تغییر نداده |
| پیشنهاد | — |

## B-M42-03 — باطری تست پایه (در همان session، پیش از بخش‌ها)

| فیلد | مقدار |
|---|---|
| Test ID | B-M42-03 |
| محیط | backend :8000 (DB تازهٔ `/tmp/m42-data`) + FE :5173 |
| Commit | af36cf9 |
| دادهٔ اولیه | DB ایزولهٔ تازه؛ `NIMKAT_OTP_IP_LIMIT=100000`؛ trio کوکی؛ `TRUST_PROXY=1`؛ غیر-production |
| مراحل | کل باطری E2E (tsc + unit + vitest + Playwright) |
| Expected | بدون شکست جدید |
| Actual | **tsc=0 · backend=147/147 · vitest=127/127 (15 فایل) · E2E=120/121** — تنها شکست `final-qa-gate.spec.ts:108` (B3&B4: `expect(days).toBeGreaterThanOrEqual(5)` دریافت **3**) |
| وضعیت | **PASS** (شکستِ شناخته‌شدهٔ B-40-01/B-41-03 — ریشه‌یابی در 11) |
| مدرک | `evidence/m42-e2e-fresh.log` · شمارهٔ سه اجرای تازهٔ متوالی M40/M41/M42 همگی 120/121 |
| شدت | شکست E2E = P3 (ایداد/انتظار تست — ریشه در 11) |
| بازتولید | اجرای باطری روی DB تازه |
| پیامد کاربر | بدون اثر بر مسیرهای حیاتی؛ تقویم از مسیرهای دیگر سبز (02) |
| پیشنهاد | اصلاح انتظار تست در بازهٔ جدا (تغییر تست در M42 ممنوع بود) |

## نتیجهٔ بخش
Baseline سالم، صفر تغییر محصولی، شماره‌ها قابل استناد.
