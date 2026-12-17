# 11 — نمایهٔ شواهد (M41)

**مبنای:** `36b0f78` · همهٔ مسیرها نسبت به ریشهٔ repo.

## اسناد M41 (همین پوشه)

| فایل | محتوا |
|---|---|
| `00-EXECUTIVE-DECISION.md` | تصمیم A/B/C/D = **C** + ماتریس + شروط |
| `01-FEATURE-ACCEPTANCE.md` | ۳۵ حوزهٔ قابلیت با شاهد |
| `02-PAGE-ACCEPTANCE.md` | ۵۶ صفحه ×۲ عرض + ۲۴ چک اولویت + ۴۲ بازدید نقشی |
| `03-API-ACCEPTANCE.md` | ماتریس ۲۱۸ مسیر ×۳ persona (۶۴۸ probe) |
| `04-USER-JOURNEYS.md` | ۵۰ سناریو (شاگرد۱۸/مدرس۱۳/خانواده۶/ادمین۱۳) |
| `05-BUGS-AND-RISKS.md` | تکلیف B-40-01..06 + B-41-01..05 |
| `06-SECURITY-ACCEPTANCE.md` | ۱۶ آزمون اجراشده + بازبینی کد + BLOCKEDها |
| `07-EXTERNAL-SERVICES.md` | ۵ سرویس × ۴ وضعیت |
| `08-PERFORMANCE-RESULTS.md` | اعداد local + N/Aها |
| `09-SERVER-READINESS.md` | local PASS + BLOCKEDهای سرور واقعی |
| `10-GO-LIVE-CHECKLIST.md` | ۱۸ بند مسئول/پیش‌نیاز/وضعیت/اولویت |
| `11-EVIDENCE-INDEX.md` | همین فایل |

## شات‌ها — `evidence/screenshots/`

| فایل | چه چیزی را اثبات می‌کند |
|---|---|
| `student-home-1366.png`, `student-panel-1366.png` | پنل شاگرد |
| `teacher-panel-1366.png` | پنل مدرس |
| `parent-panel-1366.png` | پنل خانواده |
| `admin-panel-1366.png`, `admin-support-1366.png` | کنسول ادمین + پشتیبانی |
| `editor-admin-1366.png` | ادیتور |
| `b4001-class6-month0.png` | **B-40-01:** آذر ۱۴۰۵ = ۳ روز قابل رزرو |
| `b4001-class6-month1.png` | **B-40-01:** دی ۱۴۰۵ = ۱۳ روز قابل رزرو (ماه بعد) |
| `b4001-calendar-current-month.png`, `b4001-calendar-next-month.png` | همان اثبات روی `/classes/1` |
| `b4003-integrations-payment-card.png` | **B-40-03:** کارت پرداخت «ثبت نشده» |
| `xss-blog-search-probe.png` | **S6:** پروب XSS جستجوی وبلاگ (بدون تزریق) |

## خروجی‌های خام در `/tmp` (در طول مأموریت)

| فایل | محتوا |
|---|---|
| `/tmp/m41-api-sweep.js` → `/tmp/m41-api-sweep.json` | ۶۴۸ probe سه‌نقشی (۳ اجرا؛ نسخهٔ نهایی پاک) |
| `/tmp/m41-page-walk.js` → `/tmp/m41-pages-guest.json` | ۱۱۲ بازدید مهمان + priorityWidths |
| `/tmp/m41-role-walk.js` → `/tmp/m41-pages-roles.json` | ۴۲ بازدید نقشی + ۷ شات |
| `/tmp/m41-e2e-run1.log` | باتری تازه: **۱۲۰/۱۲۱** |
| `/tmp/m41-e2e-run2.log` | باتری کثیف: **۱۱۰/۱۲۱** (B-40-04) |
| `/tmp/m41-perf.mjs` → `/tmp/m41-perf.json` | کارایی local |
| `/tmp/m41-sh-n.txt`, `/tmp/m41-shellcheck-err.txt` | bash -n / shellcheck |
| `/tmp/m41-bak/` | backup رمزنگاری‌شده + restore سالم |
| ورودی‌ها: `/tmp/m40-pages.txt` (56) · `/tmp/m40-api-list.txt` (218) | فهرست‌های ممیزی |

## مراجع پابرجا

- **M40:** `docs/production/acceptance-audit/` (`36b0f78`) — گزارش پیشین + شات‌های ۹تایی.
- **قرارداد E2E:** `00-EXECUTIVE-SUMMARY.md` M40 و مستندات M37 (trio کوکی، `TRUST_PROXY=1`، OTP فیلد `mobile`، DB ایزوله).
- **اسناد استقرار:** `docs/production/UBUNTU-22.04-DEPLOYMENT-PLAN.md`, `docs/production/PRODUCTION-ENVIRONMENT.md`, `releases/nimkat-final-release/`.

## نکتهٔ دوام

- فایل‌های `/tmp` تا پایان نشست در دسترس‌اند؛ **تحویل نهایی = همین ۱۲ سند + شات‌ها** در git. اعداد کلیدی داخل اسناد بازنویسی شده‌اند تا بدون `/tmp` هم قابل استناد باشند.
