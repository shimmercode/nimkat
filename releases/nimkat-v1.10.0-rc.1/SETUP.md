# راهنمای نصب و راه‌اندازی — Nimkat `v1.10.0-rc.1` (تست‌شده)

این دقیقاً همان رویه‌ای است که برای RC روی یک clone تازه اجرا و PASS شد.

## ۱. پیش‌نیازها

- Node.js ≥ 22 (تست‌شده با 22.22.x)
- npm ≥ 10
- (اختیاری در Production) ClamAV با INSTREAM روی TCP 3310 برای آپلود مادهٔ آموزشی
- (اختیاری) Ollama محلی برای دستیار پشتیبانی خودکار

## ۲. نصب از صفر (تأییدشده)

```bash
git clone <repo-url> nimkat && cd nimkat
git checkout <release-commit>

# بک‌اند — اسکریپت‌های npm نباید اجرا شوند (باینری از پیش ساختهٔ better-sqlite3 v13)
cd backend && npm ci --ignore-scripts && cd ..

# فرانت
cd frontend && npm ci --ignore-scripts && cd ..

# بیلد پروداکشن فرانت
cd frontend && npm run build && cd ..
```

**قید مهم:** `npm install/ci` بدون `--ignore-scripts` در محیط‌های بدون کامپایلر گیر می‌کند (node-gyp برای better-sqlite3)؛ در نسخهٔ 13 باینری آماده وجود دارد و با `--ignore-scripts` لود می‌شود.

## ۳. اجرا (دو فرآیند)

```bash
# بک‌اند (پورت 8000)
cd backend
NODE_ENV=production \
NIMKAT_SECRET='<حداقل ۳۲ کاراکتر تصادفی>' \
NIMKAT_SETTINGS_KEY='<۶۴ کاراکتر hex — جدا پشتیبان‌گیری شود>' \
APP_ORIGINS='https://your-domain.ir' \
PUBLIC_SITE_URL='https://your-domain.ir' \
COOKIE_SECURE=true \
PORT=8000 \
node src/server.js

# فرانت (پورت 5173؛ پروکسی /api → 8000)
cd frontend
API_INTERNAL_URL=http://127.0.0.1:8000 \
SITE_URL=https://your-domain.ir \
NODE_ENV=production \
npx next start --hostname 0.0.0.0 --port 5173
```

- پایگاه‌داده SQLite در اولین اجرا خودکار ساخته و seed می‌شود (`NIMKAT_DATA_DIR`).
- محیط Development با OTP آزمایشی (`devCode` در پاسخ API) کار می‌کند؛ Production هرگز `devCode` نمی‌دهد.
- برای iframe/امبد تحت دامنهٔ متفاوت: trio کوکی `COOKIE_SECURE=true COOKIE_SAME_SITE=none COOKIE_PARTITIONED=true` (الزامات `NIMKAT_STRICT_PRODUCTION` را ببینید).

## ۴. Smoke پس از راه‌اندازی

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5173/          # 200
curl -s http://127.0.0.1:5173/api/classes | head -c 80                   # JSON کلاس‌ها
curl -s http://127.0.0.1:5174/sitemap.xml | grep -c '<loc>'              # > 0
curl -s -X POST http://127.0.0.1:5173/api/auth/otp/request \
  -H 'content-type: application/json' -d '{"mobile":"09120000000"}'      # بدون devCode در production
```

چک‌لیست کامل: `STAGING-SMOKE.md`.

## ۵. بازیابی (Recovery)

- **بازیابی دیتابیس:** `BACKUP_RESTORE.md`.
- **پیش‌نویس ویرایشگر:** ویرایشگر صفحه‌ساز هر تغییر را با تأخیر ۵۰۰ms در `localStorage` ذخیره می‌کند؛ پس از کرش/بستن ناخواسته، دکمهٔ «بازیابی تغییرات محلی» در همان صفحه پیش‌نویس را برمی‌گرداند (تست E2E دارد).
- **نسخه‌های صفحه:** هر ذخیره، snapshot در `page_versions` می‌گذارد؛ بازیابی از مودال «نسخه‌ها» در ویرایشگر.
- **بازگشت انتشار:** دکمهٔ «خروج از انتشار» پیش‌نویس را حفظ و صفحهٔ عمومی را به حالت 404 برند-دار می‌برد.

## ۶. چیزهایی که نباید وارد Release/مخزن شود

- فایل واقعی `.env` (فقط `.env.example` tracked است)
- `NIMKAT_SECRET` / `NIMKAT_SETTINGS_KEY` واقعی، کلید درگاه، توکن SMS
- اسکن نمایش مخزن در این RC انجام شد: هیچ Secret واقعی tracked نیست (فقط placeholderهای نمونه با برچسب تغییر در production)
