# 09 — UX & Resilience (M42)

- **محیط:** Chromium واقعی + Playwright روی FE `:5173` (locale fa-IR، تایم‌زون Asia/Tehran) · commit `af36cf9`
- **نتیجه:** **10 PASS / 0 FAIL** · صفر `pageerror` در کل اجرا · شواهد: `evidence/results/m42-ux.json` + شات‌ها در `evidence/screenshots/`

| ID | سناریو | وضعیت | Actual (خلاصه) |
|---|---|---|---|
| UX-01 | عرضهای موبایل/دسکتاپ: بدون افقی اضافه | **PASS** | /@360:overflow=0 / /classes@360:overflow=0 / /blog@360:overflow=0 / /faq@360:overflow=0 / /@1280:overflow=0 / /classes@1280:o |
| UX-02 | RTL، اعداد فارسی، منطقهٔ زمانی | **PASS** | {"dir":"rtl","lang":"fa","persianDigits":true,"tz":"Asia/Tehran"} |
| UX-03 | جلوگیری از ارسال دوباره با کلیک چندباره | **PASS** | otpRequests=1 inputFound=true btnFound=true clicked=true |
| UX-04 | قطع شبکه هنگام ناوبری سمت کاربر: پیام خطای قابل فهم، بدو | **PASS** | url=http://127.0.0.1:5173/blog friendly=true stack=false text="اتصال به نیمکت برقرار نیست\n\nاتصال اینترنت را بررسی و دوباره  |
| UX-05 | refresh وسط صفحه، back، چند تب | **PASS** | reload=true back=http://127.0.0.1:5173/ tab2=true |
| UX-06 | انقضای نشست در مرورگر | **PASS** | url=http://127.0.0.1:5173/profile stack=false text="پرش به محتوای اصلی\nنیمکت\nکلاس‌ها و اساتید\nکلاس‌های گروهی\nنیم‌چت\nویژه |
| UX-07 | حالت Empty (نتیجهٔ بدون مورد) | **PASS** | emptyMsg=true len=1251 |
| UX-08 | پیام خطای قابل فهم برای کد اشتباه | **PASS** | hasError=true stack=false submitted=true codeInput=true |
| UX-09 | a11y پایه: alt تصاویر، نام دکمه‌ها، lang/dir | **PASS** | {"imgs":11,"noAlt":0,"btns":37,"emptyBtn":0,"lang":"fa","dir":"rtl"} |
| UX-10 | شات‌های شواهد (screenshots) | **PASS** | files=16 |

## پوشش الزامات بخش ۹

- **عرض‌ها:** 360 و 1280 روی `/`, `/classes`, `/blog`, `/faq` → overflow ≤4px (UX-01) + شات موبایل/دسکتاپ.
- **RTL/شمسی/ساعت/TZ:** `dir=rtl` · `lang=fa` · اعداد فارسی در متن (UX-02).
- **فرم طولانی/کلیک چندباره:** دو کلیک پشت‌سر روی «ارسال کد تأیید» → حداکثر ۱ درخواست OTP (UX-03).
- **شبکهٔ قطع:** آفلاین هنگام ناوبری سمت کاربر → پیام خطای دوستانه، **صفر stack trace در صفحه** (UX-04) + شات.
- **refresh وسط عملیات / back / چند تب:** بدون سفیدی/خرابی (UX-05).
- **session expiry:** با باطل‌سازی کامل نشست (access+refresh+revoked) → هدایت/پیام درست بدون trace (UX-06) + شات.
- **پیام خطای قابل فهم:** کد OTP اشتباه → پیام فارسی مشخص بدون trace (UX-08) + شات.
- **جلوگیری از ارسال دوباره:** در UX-03.
- **Loading/Empty:** حالت empty نتیجهٔ جست‌وجوی وبلاگ با پیام قابل فهم (UX-07) + شات.
- **a11y پایه:** صفر تصویر بدون `alt`، صفر دکمهٔ بدون نام قابل دسترس، lang/dir ✓ (UX-09).
- **هیچ stack trace به کاربر عادی:** در همهٔ سناریوهای خطای above بررسی و صفر بود.

## شات‌های شواهد (`evidence/screenshots/` — ۱۶ فایل)

home-desktop · classes-desktop-1280 · classes-mobile-390 · blog-desktop · blog-mobile-390 · faq-desktop · login-desktop · login-error · network-error-state · session-expired · empty-state · mobile-home-360 · admin-club · admin-earnings · student-profile · not-found-404.

## نتیجهٔ بخش
UX در مسیرهای تست‌شده برای استفادهٔ واقعی قابل قبول است؛ هیچ نشت trace به کاربر دیده نشد.
