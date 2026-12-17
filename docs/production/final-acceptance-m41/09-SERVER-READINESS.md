# 09 — آمادگی سرور (M41)

**مبنای:** `36b0f78` · **واقعیت محیط:** این sandbox **Debian/locally** است؛ **Ubuntu 22.04 واقعی، nginx، certbot، ufw در دسترس نیستند.** طبق قاعدهٔ مأموریت، **هر آزمونی که محیط واقعی می‌خواهد = BLOCKED** (پنهان نمی‌شود).

## جدول وضعیت‌ها

| # | آیتم | آزمون | نتیجه |
|---|---|---|---|
| 1 | Syntax اسکریپت‌های تحویلی | `bash -n` روی **۷ فایل `.sh`** ثبت‌شده در git | **PASS** (۷/۷) |
| 2 | استاتیک ShellCheck | نصب مستقل `shellcheck-py 0.12.0` (pip) روی همان ۷ فایل | **PASS با قید**: `shellcheck -S error` = **۰ خطا**؛ در سطح warning سبک (SC2015/SC2064/SC2034…) ۱۸۱ خط خروجی ثبت (`/tmp/m41-shellcheck-err.txt`) — هیچ‌کدام خطا نیست |
| 3 | بالا آمدن سرویس محلی | backend `:8000` + frontend `:5173` با env ایزوله | **PASS** — health `{"ok":true}` و `/`=200 |
| 4 | ماژول بومی (better-sqlite3) | بارگذاری در unit/backup | **PASS** (cwd=backend رعایت شد) |
| 5 | Backup/Restore زنده | `scripts/backup.js backup` → `restore` در دایرکتوری جدید | **PASS** — `integrity: ok`، تطابق ردیف‌ها (57 کاربر، 9 رزرو) |
| 6 | systemd (ایستا) | خواندن یونیت‌ها از پلان: `User=nimkat`، `ExecStart=…node src/server.js` و `npx next start`، `Restart=always` | **PASS (فقط بازبینی متنی)** — اجرای واقعی systemd = **BLOCKED** |
| 7 | nginx (ایستا) | `releases/nimkat-final-release/nginx.conf`: یک `server`، `proxy_pass`ها، هدرهای nosniff/XFO/referrer | **PASS (فقط بازبینی متنی)** — `nginx -t` و اجرا = **BLOCKED** (باینری نیست) |
| 8 | env/مجوزها | پلان: `EnvironmentFile` توسط root خوانده می‌شود (بدون باز کردن برای nimkat) | **PASS (بازبینی)** — تأیید روی سرور = **BLOCKED** |
| 9 | cron/پشتیبانی دوره‌ای | اسکریپت/مستند در پلان (M39 هم bash -n) | **PASS (بازبینی)** — اجرای cron واقعی = **BLOCKED** |
| 10 | log-rotate | پیکربندی در پلان/اسکریپت | **PASS (بازبینی)** — چرخش واقعی = **BLOCKED** |
| 11 | certbot/TLS/HSTS | پلان `certbot --nginx --hsts` + `add_header Strict-Transport-Security` | **PASS (بازبینی)** — صدور گواهی واقعی = **BLOCKED** |
| 12 | ufw/fail2ban | پلان (M39) | **PASS (بازبینی)** — اجرا = **BLOCKED** |
| 13 | **محیط Ubuntu 22.04 واقعی** | اجرای واقعی کل زنجیره (systemd+nginx+certbot+ufw+cron) | **BLOCKED — محیط مأموریت Ubuntu نیست** |
| 14 | Deploy واقعی Render | فقط در M36 انجام شده؛ در M41 ممنوع/غیرقابل‌دسترس | **BLOCKED** |

## نتیجه

- **local:** بوت، health، backup/restore، اسکریپت‌ها (syntax+shellcheck-error) — **PASS**.
- **Go-Live واقعی:** تأیید نهایی فقط روی **سرور Ubuntu 22.04 + Deploy واقعی** ممکن است — همهٔ بندهای 13–14 در `10-GO-LIVE-CHECKLIST.md` به‌عنوان پیش‌نیاز باقی می‌مانند.
- **هیچ ادعایی از جنس «سرور آماده است» بدون اجرای واقعی نوشته نشده است.**
