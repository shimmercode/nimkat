# RELEASE-CHANGELOG — از `nimkat-final-delivery-1.0.0` (۷ دسامبر) تا `9316232` (۹ دسامبر، m34)

> فقط تغییرات commit‌شدهٔ شاخهٔ `arena/a0252607-nimkat`. Deploy نشده.

## m33 — `3b7b040` (کارایی/پایداری)
- **API:** gzip + کش `304` از مسیر proxy (بدون تداخل با کش partitioned کوکی).
- **CLs فونت:** fallback متریک‌شده + `preload` وزن‌های واقعی → CLS به سمت صفر.
- **هارنس:** ابزار lab و بودجه‌های اندازه‌گیری.

## m34 — `9316232` (مغایرت‌زدایی ممیزی + آماده‌سازی Release)
### بازیابی Home
- `HomeBanners.jsx` + `TestimonialsSlider.jsx` بازیابی از `a44b986`؛ CSS بنر/اسلایدر در `home-addons.css` (scope شده).
- `Home.jsx`: سکشن بنرها قبل از `#intro-video` + اسلایدر با تیتر «نظرات تأییدشده»؛ حذف آرایهٔ قلابی `TESTIMONIALS` (نام/امتیاز/شمار جعلی) — داده فقط از `GET /api/testimonials`.
- «Stars» فقط در hero-trust (بازیابی‌شده).

### تست
- **۵ تست `test.skip` → `test`** (B-A8/1,3,4,5,6): `grep -r "test.skip" frontend/tests` = **۰**؛ هیچ assertion تغییر نکرد؛ همگی در سوئیت کامل سبز.
- `zz-ba2-motion.spec.ts` B-A2/B: کلید dismissal پرومودال MEHR05 با `addInitScript` (همان الگوی مستندشدهٔ تست بالایی) — رفع تداخل `[role=dialog]` بدون دست‌زدن به assertion.

### اسناد
- بازیابی n28 = `docs/production/FINAL-DEEP-DEBUG-REPORT.md` از `4add228` + provenance.
- بازیابی `docs/session-s8-evidence/SESSION-RECOVERY.md` از `4add228` (سطرهای ۲۷–۲۸).
- به‌روزرسانی `docs/aban-1405/REQUIREMENT-LEDGER.md` (B-A8، B-S4) با شواهد جدید.
- بخش وضعیت نهایی در `docs/audits/NIMKAT-COMPLETE-PROJECT-AUDIT.md`.
- چهار سند Release + گزارش نصب: `docs/release/FINAL-RELEASE-READINESS-REPORT.md`، `FINAL-LEDGER-RECONCILIATION.md`، `EXTERNAL-SERVICES-READINESS.md`، `RELEASE-CHANGELOG.md`، `INSTALLATION-VERIFICATION.md`.

### زیرساخت مخزن
- رفع `shallow`: ۸۱ → **۱۰۵ کامیت**، ریشه `f575c1e` (backup: `/tmp/shallow.bak`)؛ `git fsck` پاک.

### بستهٔ Release
- `dist/nimkat-release-9316232.zip` — ۷۷۹ فایل، ۷٬۳۰۶٬۴۳۵ بایت، SHA-256 `50d4660a840d0c3986ea33533569a6ed3f13f001e0ec13a1d64dbae46c5395ed`.

## بدون تغییر (صراحتی)
- هیچ فیچر جدید، بازطراحی UI، تغییر معماری یا Batch گسترده.
- هیچ Deploy / تغییر Demo-Production-Staging / سرویس پولی جدید.
- هیچ تست حذف/ضعیف‌نشده؛ هیچ Secret در گزارش یا بسته.
