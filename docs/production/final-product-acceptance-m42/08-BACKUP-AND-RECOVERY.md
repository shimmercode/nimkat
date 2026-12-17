# 08 — Backup & Recovery (M42)

- **محیط:** CLI `backend/scripts/backup.js` (offline/operator) + instance بازیابی‌شده روی `:8004` + `kill -9` روی `:8002` · commit `af36cf9`
- **کلید:** `NIMKAT_BACKUP_KEY` تصادفی ۶۴هکسی مجزا از settings.key (هرگز در سند/گزارش ثبت نشد)
- **نتیجه:** **6 PASS / 0 FAIL** · شواهد: `evidence/results/m42-recovery.json`

| ID | سناریو | وضعیت | Actual (خلاصه) |
|---|---|---|---|
| R-01 | پشتیبان‌گیری کامل رمزگذاری‌شده | **PASS** | code=0 out={"bytes":1454080,"created":true} exists=true header="NIMKAT-BACKUP-1\n" bytes=1939009 |
| R-02 | بازیابی روی دیتابیس خالی: تطابق مجموعه داده | **PASS** | code=0 out={"restored":true,"integrity":"ok"} same=true src={"users":197,"classes":9,"class_occurrences":146,"bookings":34,"bookin |
| R-03 | رد کلید غلط بازیابی | **PASS** | code=1 err=Unsupported state or unable to authenticate data
 targetLeft=false |
| R-06 | kill -9 ناگهانی: دیتابیس سالم + ثبات وضعیت رزروها + سروی | **PASS** | integrity=ok bookingsEqualBeforeKill=true (34/34 — مقایسهٔ درست بلافاصله قبل/بعد از kill+restart) health=ok / note: فایل DI-12 (15 |
| R-04R-first-boot | نمونهٔ مسیرها روی دادهٔ بازیابی‌شده (first-boot) | **PASS** | health=200 classes=200(9 rows) login=true payments=200 earnings=200 blog=200 integrity=ok bookings=34 |
| R-04R-after-restart | نمونهٔ مسیرها روی دادهٔ بازیابی‌شده (after-restart) | **PASS** | health=200 classes=200(9 rows) login=true payments=200 earnings=200 blog=200 integrity=ok bookings=34 |

## جزئیات

- **R-01:** پشتیبان کامل رمزگذاری‌شده (AES-256-GCM با هدر `NIMKAT-BACKUP-1`) از `/tmp/m42-di-data` → `/tmp/m42-backup.enc`.
- **R-02:** بازیابی روی دیارتکتوری **خالی/جدید** → `integrity: ok` + شمارش برابر همه جداول کلیدی: users/classes/occurrences/bookings/booking_seats/payment_intents/ledger_journals/ledger_entries/editor_media/learning_materials/auth_sessions/parent_links/chat_rooms (**34 رزرو برابر**).
- **R-03:** کلید غلط → خطای GCM «Unable to authenticate data»، خروجی غیرصفر، **هیچ دایرکتوری بازیابی‌شده‌ای باقی نماند** (رد کلید غلط + بدون باقی‌ماندن دادهٔ ناقص).
- **R-04 (first-boot):** `:8004` روی دادهٔ بازیابی‌شده: health/classes/login/admin-payments/earnings/blog همگی 200 + `integrity=ok` + bookings=34.
- **R-04 (after-restart):** توقف و بالا آوردن دوبارهٔ همان instance → همان نتایج («restart بعد از restore» و «تکرار مسیرها»).
- **R-06 (kill -9):** `SIGKILL` ناگهانی پروسهٔ `:8002` → بالا آوردن مجدد → `PRAGMA integrity_check=ok` + **وضعیت 34 رزرو دقیقاً برابر اسنپ‌شات بلافاصله قبل از kill** (`evidence/results/m42-bookings-before-kill.txt`) + health ok → **بدون DB ناسالم**.
- مقایسهٔ DI-12: فایل `m42-bookings-before-restart.txt` (27 رزرو، 15:55) قدیمی‌تر از اجرای concurrency روی همان DB است (+7 رزرو از harness، نه از kill)؛ مقایسهٔ معتبر = before-kill ↔ after = **برابر**.

## نتیجهٔ بخش
پشتیبان/بازیابی/رد کلید غلط/restart/قطع ناگهانی همه سبز؛ مجموعه دادهٔ شامل کاربر/کلاس/رزرو/تراکنش/تنظیمات بازتولید شد (رسانه: رکورد رسانه در این DB صفر بود → تطبیق بایت فایل NA، با ذکر دلیل).
