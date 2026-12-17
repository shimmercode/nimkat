# 10 — چک‌لیست Go-Live (M41)

**مبنای:** `36b0f78` · وضعیت‌ها: `DONE` (بسته‌شده با شاهد) · `TODO` (باز) · `BLOCKED` (به محیط/مجوز وابسته). **اولویت:** P1 = بدون آن Go-Live نمی‌شود · P2 = قبل از اعلام عمومی · P3 = بهبود.

| # | آیتم | مسئول (پیشنهادی) | پیش‌نیاز | وضعیت | اولویت |
|---|---|---|---|---|---|
| 1 | merchantId واقعی Zarinpal + تست تراکنش بدون هزینهٔ معنادار | مالک محصول/مالی | دسترسی پنل زarinpal | **TODO** | **P1** |
| 2 | Kavenegar apiKey + template + یک OTP واقعی تستی | مالک محصول | حساب Kavenegar | **TODO** | **P1** |
| 3 | کلنت ClamAV روی سرور (یا پذیرش رسمی 503 برای بارگذاری فایل) | DevOps | دسترسی سرور | **TODO** | **P1** |
| 4 | Skyroom credentials (یا تصمیم صریح «بدون کلاس آنلاین») | مالک محصول | حساب Skyroom | **TODO** | P2 |
| 5 | اصلاح تست تقویم `final-qa-gate` B4 (B-41-03) | QA | — | **TODO** | P2 |
| 6 | تصمیم و اجرای CSP سراسری (B-41-02) یا ثبت پذیرش رسمی | امنیت/توسعه | بررسی compatibility | **TODO** | P2 |
| 7 | Deploy واقعی backend روی `nimkat-backend-onrender` با envهای production + health | DevOps | بندهای 1–2 | **BLOCKED** | **P1** |
| 8 | Deploy واقعی frontend از خروجی `dist` (`nimkat-frontend-onrender`) + smoke عمومی | DevOps | بن 7 | **BLOCKED** | **P1** |
| 9 | smoke کارایی روی URL عمومی (health/خانه/یک API) | QA | بن 8 | **BLOCKED** | P2 |
| 10 | تأیید Ubuntu 22.04 واقعی: systemd + `nginx -t` + certbot/TLS/HSTS + ufw + cron + log-rotate | DevOps | سرور | **BLOCKED** | **P1** |
| 11 | راستی‌آزمایی env سرور (مجوز فایل env، `User=nimkat`، `Restart=always`) | DevOps | بن 10 | **BLOCKED** | **P1** |
| 12 | بازیابی backup واقعی روی سرور (کلید رمزنگاری جداگانه، `restore` در دایرکتوری جدید) | DevOps | بن 10 | **BLOCKED** | **P1** |
| 13 | rollback plan (نسخهٔ قبلی Render + ZIP) دوباره اجرا/مرور شود | DevOps | — | **TODO** (M38/M39 پابرجا) | P2 |
| 14 | رفع/ثبت B-41-01 (ترتیب auth در attendance) | توسعه | — | **TODO** | P3 |
| 15 | ثبت/بستن B-41-04 (BlogListClient بدون مصرف) و B-41-05 | توسعه | — | **TODO** | P3 |
| 16 | پاک‌سازی داده‌های seed/تست از DB تولید (اگر seed روی production هم می‌‌نشیند) | DevOps | بررسی seed هنگام Deploy | **TODO** | **P1** |
| 17 | مانیتورینگ اولیه (health endpoint + لاگ‌ها) بعد از Deploy | DevOps | بن 8 | **BLOCKED** | P2 |
| 18 | برچسب نسخه/تگ git از همین کامیت برای تحویل | مالک | — | **TODO** (کامیت M41) | P2 |

**جمع:** ۱۸ بند → **۰ DONE (تأیید واقعیِ Production هنوز ممکن نبوده)** · **۱۱ TODO** (بندهای ۱–۶، ۱۳–۱۶، ۱۸) · **۷ BLOCKED** (بندهای ۷–۱۲، ۱۷ = Deploy/سرور/اتصال). **تصمیم `00` = C (Go مشروط)** دقیقاً همین بندها را می‌طلبد.
