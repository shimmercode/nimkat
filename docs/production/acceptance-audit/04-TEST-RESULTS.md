# ۰۴ — نتایج تست‌ها (Test Results) — ممیزی M40

**کامیت:** `5a56204` · اجرای واقعی در تاریخ ۲۰۲۶-۱۲-۱۷ (UTC) · محیط: Debian12 sandbox، Node v22.22.3، **استک production-mode محلی** (`next start` :5173 + `node src/server.js` :8000) با **دیتابیس آزمایشی مستقل** `NIMKAT_DATA_DIR=/tmp/m40-e2e-data`.

## خلاصهٔ سرتیتر

| # | باطری | فرمان | نتیجه | مدت |
|---|---|---|---|---|
| ۱ | نوع‌کد فرانت | `frontend: npm run typecheck` | ✅ **PASS — ۰ خطا** | ۱.۰s |
| ۲ | یونیت بک‌اند | `backend: npm test` (`node --test tests/*.test.js`) | ✅ **۱۴۷ pass / ۰ fail / ۰ skipped** | ۴۵.۲s |
| ۳ | یونیت فرانت | `frontend: npm test` (`vitest run`) | ✅ **۱۲۷ pass / ۱۵ فایل** (۰ fail) | ۱۷.۲s |
| ۴ | E2E مرورگر واقعی | `frontend: npm run test:e2e` (اجرای معیار، DB تازه) | ⚠️ **۱۲۰ pass / ۱ fail / ۰ skipped** از ۱۲۱ | ۳.۰min |
| | **مجموع pass** | | **۳۹۴** (شامل typecheck) + **۱ شکست** | |

- **Skip سراسری (test.skip):** ۰ — طبق سند release هیچ تستی skip ندارد و در هیچ‌کدام از اجراها skip ظاهر نشد.
- **حذف/ضعیف‌سازی assertion:** ۰ — هیچ فایل تستی/سورسی در M40 تغییر نکرد (`git diff3fb4fe5..HEAD` فقط docs+releases).
- **Flaky:** ۱ مورد مشاهده‌شده (در ذیل)؛ بدون retry خودکار.

---

## ۱) جزئیات E2E (۱۲۱ تست در ۲۴ spec file)

### اجرای معیار (رسمی)
`NIMKAT_E2E_DB_PATH=/tmp/m40-e2e-data/nimkat.db` + `CHROMIUM_EXECUTABLE_PATH` (کروم واقعی 158.0.8127.0) + سرورهای production-mode:
- **۱۲۰ پاس، ۱ شکست (۳.۰ دقیقه)**

**شکست رسمی — `tests/e2e/final-qa-gate.spec.ts:108` (B3&B4):**
```
Error: expect(received).toBeGreaterThanOrEqual(expected)
Expected: >= 5    Received: 3
> 171 | expect(await days.count()).toBeGreaterThanOrEqual(5);   // .nk-cal__day.is-bookable (کلاس /classes/6)
```
- قطعی/تکرارپذیر: در **۲ اجرا** با دیتابیس تازه تکرار شد (اجرای اول + اجرای معیار).
- شاهد داده (`/tmp/m40-e2e-data`): `class_occurrences` برای کلاس‌های **۱ و ۶ = ۰ ردیف آینده** (از ۲۰۲۶-۱۲-۱۷ به بعد) در مجموع **۱۴۸ ردیف کل**.
- نتیجه: **باگ B-40-01** ( Horizon/seed تقویم رزرو یا حساسیت تست به تاریخ — پیشنهاد راهکار در `05`).

### اجرای غیرمعیار اول (برای شفافیت؛ در شمارش رسمی لحاظ نشده)
- **`zz-bx-group.spec.ts:79` شکست** با پیام `NIMKAT_E2E_DB_PATH لازم است` — **خطای پیکربندی هارنس از طرف اجراکننده** (این env جزء قرارداد CI در `docs/release/FINAL-RELEASE-READINESS-REPORT.md` بند «دو اصلاح محیطی» است و در اجرای اول تنظیم نشده بود). با env درست در اجرای معیار → **پاس شد**. (باگ محصول نیست؛ اصلاح هم انجام نشد — فقط env درست شد.)

### اجرای تشخیصی روی دیتابیس کثیف (شکست دوم — علت‌یابی)
- هر دو spec پرداختی در این اجرا شکستند (عدم رسیدن به `/payment/result`؛ backend لاگ `SERVICE_NOT_CONFIGURED`).
- **علت ریشه‌ای اثبات‌شده:** تست #۱۲۱ `zzz-bx-gateway-failclosed` سرویس پرداخت را روی نسخهٔ پیکربیده‌شده/غیرفعال می‌گذارد و ارائه‌دهندهٔ `local_dev` فقط با `version===0` فعال می‌شود (`backend/src/modules/settings/providers.js:66`) → پس از آن، هر اجرا بدون دیتابیس تازه پرداخت را fail-closed می‌کند.
- **نتیجهٔ فرایندی (باگ B-40-04):** این باطری **«دیتابیس تازه در هر اجرا»** را اقتضا دارد؛ اجرای معیار با DB تازه انجام شد و ۱۲۰/۱۲۱ گرفت.
- ⚠️ هیچ retry بی‌دلیلی انجام نشد؛ دو اجرای اضافه فقط **تشخیصی/طبق قرارداد هارنس** بودند و علتشان همین‌جا ثبت است.

### پوشش موضوعی E2E (۲۴ spec)
ورود/OTP (۱۰) · سرچ (F/1,B5) · رزرو/تقویم (B3-B4 **شکست**, F/2) · پرداخت/کیف (B-X3, B-X6 fail-closed, commerce, operations) · ادمین (analytics, integrations, readiness, refunds, moderation, teaching, shop, support) · پشتیبانی responsive (۸ نما‌عرض) · ویرایشگر CMS (page-editor9 + editor-advanced2 + sixpack1) · کلاب (3+M27/3) · خانواده (parent scope) · چت/دعوت (remaining-flows) · نقشه/جغرافیا (GEO1-10) · proxy-security (۳: Origin, X-Forwarded-Host, rotation XFF) · نمایه/RTL/reduced-motion · PWA offline · sitemap/SSR.

---

## ۲) تست‌های واحد/یکپارچه

### بک‌اند — `node --test tests/*.test.js`
- **۱۴۷/۱۴۷ pass** (۴۵.۲s، `cancelled=0 skipped=0 todo=0`)
- نمونهٔ پوشش‌ها (از لاگ): auth/session/CSRF، rate-limit (429 و پیام retry-after)، body size (413 فارسی)، payments/ledger، integrations fail-closed، pages/CMS، chats، club، shop، support، materials، کرون/جریان‌ها، اسکیما/enum.

### فرانت — `vitest run`
- **۱۲۷/۱۲۷ در ۱۵ فایل** (۱۷.۲s؛ isolate workers؛ ۰ fail)
- پوشش کامپوننت/لوژیک: فرم‌ها، تقویم شمسی، فرمت/اعتبارسنجی، RTL، پرداخت نتیجه، نمای پنل، …

### نوع‌کد — `tsc --noEmit`
- **۰ خطا**

---

## ۳) ابزار Coverage
- **وجود ندارد:** هیچ اسکریپت `coverage` در `frontend/package.json` یا `backend/package.json` نیست؛ نه c8/vitest coverage پیکربندی شده نه istanbul.
- → **خلأ رسمی** در `09-COVERAGE-GAPS.md` («سبز بودن ≠ پوشش»).

---

## ۴) تست‌های دستی/اسکریپتی این ممیزی (غیر از باطری بالا)

| خوشه | تعداد چک | نتیجه |
|---|---|---|
| امنیت API (authz/mass-assignment/CSRF/SQLi/stack-trace/callback/IDOR/headers/XSS) | ۱۶ چک | ۱۴ PASS · ۲ NOTE/خلأ (جزئیات `06`) |
| دیتابیس (integrity/WAL/FK/unique/ledger/idempotency/session) | ۱۰ چک | ۹ PASS · **۱ یافته (FK)** → B-40-02 |
| مرورگر: واکنش‌گرایی (۶ عرض × ۳ صفحه) | ۱۸ | **۱۸ PASS** |
| مرورگر: a11y پایه (۵ صفحه × ۶ فاکتور) | ۳۰ | ۳۰ PASS (بدون حساب `/teachers`) |
| مرورگر: XSS در DOM (faq + panel) | ۲ | ۲ PASS (بلاگ: ورودی پیدا نشد → خلأ) |
| بکاپ/بازیابی روی DB آزمایشی | ۵ | **۵ PASS** (backup/restore/match104/wrong-key/mode600) |
| عملکرد (curl + بار موازی) | ۹ مسیر/سناریو | همه ۲۰۰؛ اعداد در `00`/`09` (برچسب آزمایشگاهی) |

---

## ۵) آنچه واقعاً تست شد vs فقط بازبینی کد

**واقعاً تست شد (اجرا شد و شاهد دارد):** هر۴ باطری بالا + کل probeهای جدول فوق +۱۱ اسکرین‌شات + اجرای نصب/بکاپ.

**فقط بازبینی کد (تست واقعی نشد — صراحتاً اعلام):**
- اتصال واقعی Skyroom، کلند Kavenegar با SMS واقعی، درگاه زرین‌پال واقعی (غیر از local_dev/sandbox)، clamd واقعی، موتور Ollama واقعی.
- محدودیت نرخ OTP در حالت پیش‌فرض (در هارنس E2E باز بود — عدد از کد + رفتار تأییدشده توسط `zz-proxy-security`).
- HSTS/CSP در لایهٔ nginx مرحلهٔ production (فقط سند M39 مرور شد، `nginx -t`/اجرای واقعی نشد).
- اجرای نصب روی Ubuntu 22.04 (M38 روی Debian 12 اجرا شد — قیددار).
- بار واقعی شبکه/سرور ابری (فقط loopback).

**وضعیت‌های Flaky/حساس:**
- B3&B4 (تقویم) — حساس به تاریخ/داده؛ قطعی در تاریخ اجرا.
- وابستگی ترتیب/DB بین تست‌ها (B-40-04) — اجرای معیار با DB تازه پایدار است.
