# SERVER-COMPATIBILITY — چک‌لیست سازگاری سرور مقصد

> مقادیر «اندازه‌گیری‌شده» از اجرای واقعی این پروژه (نصب مستقل ZIP + Soak/Load مأموریت Stress) گرفته شده‌اند؛ عدد فرضی وجود ندارد. موارد نیازمند سرور واقعی = Pending.

## جدول سازگاری

| نیازمندی | حداقل | پیشنهادی | وضعیت |
|---|---|---|---|
| OS | Linux x86_64 (هر توزیع modern) | Ubuntu 22.04 LTS / Debian 12 | تأیید (تست روی Linux x86_64) |
| Runtime | Node.js 22 LTS | همان نسخهٔ تست‌شده: 22.22.x | تأیید |
| npm | نسخهٔ همراه Node 22 | 10.x | تأیید |
| Database | SQLite 3 embedded (همراه better-sqlite3 v13، باینری پیش‌ساخته) | همان — مهاجرت PostgreSQL فقط برای مقیاس افقی | تأیید (نصب بدون کامپایل) |
| RAM | **حداقل 1.2GB** (بک‌اند ~۱۳۷MB RSS زیر ۲۵۰VU + فرانت ~۱۹۷MB + سیستم) | 2GB + swap 1GB | تأیید |
| CPU | 2 هستهٔ منطقی (تست‌شده: سقف ~۱,۹۲۰ RPS روی 2 vCPU) | 4 هسته برای آینده | تأیید |
| Disk | **حداقل 3GB** (node_modules هر دو ~1.5GB + بیلد .next ~۰.۲GB + DB اولیه ~۱.۲MB) | 20GB SSD (رشد DB + رسانهٔ 128MB بودجهٔ editor + بکاپ‌ها) | تأیید (اندازه‌گیری نصب مستقل) |
| دسترسی Write | `/var/lib/nimkat/data` و مسیر بکاپ | — | تأیید |
| HTTPS | الزامی (cookie Secure=true فقط با HTTPS کار می‌کند) | Let's Encrypt در reverse proxy | Pending سرور واقعی |
| Reverse Proxy | nginx/Caddy با `proxy_pass` به 3000 و 8000، X-Forwarded-For صریح | + HSTS + CSP | Pending سرور واقعی |
| WebSocket | **لازم نیست** — realtime با SSE (`/api/events`) است؛ proxy باید buffering را برای SSE خاموش کند (`proxy_buffering off`) | — | تأیید (معماری) |
| محدودیت Request | client_max_body_size 6m (بیشینهٔ واقعی: آپلود تصویر 5MB) | — | تأیید |
| Timeout | API requestTimeout 30s داخلی؛ proxy ≥ 60s برای SSE | — | تأیید |
| Compression | Next خودش gzip می‌دهد (اندازه‌گیری شد)؛ proxy نباید دوباره فشرده کند | — | تأیید |
| Cron | فقط یک job: بکاپ روزانه (خط cron در BACKUP-RESTORE §۴) | + حذف بکاپ‌های >۳۰ روز | Pending سرور واقعی |
| Queue Worker | وجود ندارد — لازم نیست | — | تأیید (N/A) |
| Process Manager | systemd دو واحد: `nimkat-api` (node backend/src/server.js) و `nimkat-web` (next start) | Restart=always | Pending سرور واقعی |
| فایروال | پورت‌های 8000/3000 فقط از localhost؛ 443 عمومی | — | Pending سرور واقعی |
| ClamAV (اختیاری) | clamd روی 127.0.0.1:3310 اگر آپلود جزوه فعال شود | apt install clamav + freshclam | Pending تصمیم مالک |
| Ollama (اختیاری) | qwen2.5:7b روی 127.0.0.1:11434 برای دستیار هوشمند | RAM اضافه ~۶GB | Pending تصمیم مالک |

## محدودیت‌های شناخته‌شدهٔ معماری

- مقیاس‌پذیری افقی (چند instance پشت LB) **بدون تغییر زیرساخت ممکن نیست** — SQLite فایل‌محور + SSE درون‌پردازه. مقیاس فعلی تک‌گره است؛ این محدودیت در گزارش‌های قبلی مستند و در `/api/admin/readiness` هم شفاف است.
- اندازه‌گیری CPU روی سندباکس gVisor معتبر نیست؛ روی سرور واقعی با `top`/`htop` هنگام load-test اندازه گرفته شود (REM-2).
