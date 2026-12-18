# گزارش تست NGL-06 — build ایزوله و حفاظت از محیط M43

تاریخ: ۲۰۲۶-۱۲-۰۶ · شاخه: `arena/a0252607-nimkat` · پیش‌نیاز: NGL-01…05

## الزام

کل چرخهٔ build و E2E پروژهٔ لیگ بازی فقط در محیط ایزوله انجام شود تا
`frontend/.next` اصلی و فرآیندهای در حال اجرای M43 (backend `:8000`، frontend `:5173`)
هیچ آسیبی نبینند. تا پیش از تکمیل تست‌های پذیرش، هیچ Release/Deploy روی Production انجام نشود.

## الگوی ایزوله (در تمام فازهای NGL-03…06 اعمال شده)

```bash
# همگام‌سازی منابع (rsync در محیط موجود نیست)
rm -rf /tmp/ngl-iso/frontend/src/views/league && cp -r frontend/src/views/league /tmp/ngl-iso/frontend/src/views/league
cp -r "frontend/src/app/(game)" "/tmp/ngl-iso/frontend/src/app/(game)"
cp frontend/src/styles/league.css /tmp/ngl-iso/frontend/src/styles/
cp backend/src/modules/gameleague/{engine.js,games.js} /tmp/ngl-iso/backend/src/modules/gameleague/

# build و استارت فقط در ایزوله
cd /tmp/ngl-iso/frontend && npm run build
BACKEND_INTERNAL_PORT=8006 npx next start --hostname 0.0.0.0 --port 5181 &
cd /tmp/ngl-iso/backend && NIMKAT_DATA_DIR=/tmp/ngl-iso/db PORT=8006 node src/server.js &

# اجرای تست‌ها
cd /tmp/ngl-iso/frontend && node e2e-ngl04.mjs          # گیت یک بازی
cd /tmp/ngl-iso/frontend && node e2e-ngl04-games.mjs    # ۹ بازی دیگر
cd /tmp/ngl-iso/frontend && node e2e-ngl05-admin.mjs    # پنل مدیریت
cd /tmp/ngl-iso/frontend && node smoke-ngl03.mjs        # رگرسیون لابی
```

- پورت‌های ایزوله: backend `:8006` · frontend prod `:5181` · dev `:5180` (dev دارای
  مشکل hydration است؛ فقط `next start` روی 5181 مجاز است).
- دیتابیس ایزوله: `/tmp/ngl-iso/db` — جدا از دیتابیس M43.
- دانش‌آموز تست: `09120000001` · ادمین: `09120000000` · دانش‌آموز دوم دوئل: `09120000077`.

## شواهد (اجرای نهایی NGL-06)

| بررسی | نتیجه |
|---|---|
| build تازهٔ ایزوله (حذف کامل `.next` ایزوله و ساخت مجدد) | **exit 0 · 0 خطا** · `BUILD_ID=6jYeiTzbNVRCC3wUwlrS2` |
| `find frontend/.next -mmin -720` روی ریپوی اصلی | **۰ فایل** — `.next` اصلی در تمام فازها دست‌نخورده |
| فرآیند backend M43 (`:8000`, pid 72930) | **زنده · HTTP 200** (بیش از ۴ ساعت uptime بدون وقفه) |
| فرآیند frontend M43 (`:5173`) | **زنده · HTTP 200** |
| backend ایزوله `:8006` / frontend ایزوله `:5181` | **200 / 200** |
| Release/Deploy روی Production | **انجام نشده** (طبق الزام تا پایان پذیرش) |

## گیت‌های کیفیت نهایی (شامل NGL-04/05/06)

| گیت | نتیجه |
|---|---|
| `tsc --noEmit` | 0 |
| vitest فرانت‌اند | 127/127 |
| `node --test` بک‌اند | 167/167 (پایدار در ۱۰ اجرای متوالی) |
| E2E گیت یک بازی (ریاضی: ورود→بازی→نتیجه→پاداش→تاریخچه) | PASS |
| E2E ۹ بازی دیگر (حافظه/واکنش/پازل/کلمه/منطق/الگو/ماze/ماجراجویی/دوئل) | **9/9 PASS** |
| E2E پنل مدیریت (دسترسی، KPI، ذخیرهٔ نسخه‌دار، فصل/جوایز/پرچم) | PASS |
| smoke رگرسیون لیگ (۱۲ صفحه، موبایل+دسکتاپ) | **SMOKE OK — بدون خطای console** |

## نتیجه

✅ build و تست کاملاً در محیط ایزوله انجام شد؛ `.next` اصلی و فرآیندهای M43 سالم‌اند؛
هیچ Release/Deploy روی Production انجام نشده است.
