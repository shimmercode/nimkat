# پشتیبان‌گیری و بازیابی دیتابیس — Nimkat `v1.10.0-rc.1` (تست‌شده در این RC)

دیتابیس SQLite در حالت WAL است؛ **کپی مستقیم `nimkat.db` بدون هماهنگی WAL مجاز نیست.**
رویهٔ زیر در همین RC اجرا و PASS شد: backup اتمیک → `integrity_check: ok` → اجرای سرور روی نسخهٔ بازگردانی‌شده با دادهٔ کامل و ورود موفق مدیر.

## ۱. پشتیبان‌گیری اتمیک (Hot Backup)

```bash
mkdir -p /backup/nimkat-$(date +%F)
node -e '
  const Database = require("better-sqlite3");
  const db = new Database(process.env.NIMKAT_DATA_DIR + "/nimkat.db");
  db.backup("/backup/nimkat-" + new Date().toISOString().slice(0,10) + "/nimkat.db")
    .then(() => { console.log("backup done"); db.close(); })
    .catch(e => { console.error("BACKUP FAILED:", e.message); process.exit(1); });
'
```

- از `backend/node_modules/better-sqlite3` استفاده می‌شود (روی سرور نصب است).
- این متد با WAL سازگار است و snapshot سازگار و اتمیک می‌گیرد.
- فایل‌های `-wal`/`-shm` را دستی کپی نکنید.

## ۲. بررسی سلامت نسخهٔ پشتیبان

```bash
node -e '
  const db = new Database("/backup/.../nimkat.db", { readonly: true });
  console.log(db.pragma("integrity_check", { simple: true }));   // باید "ok" باشد
  for (const t of ["users","classes","pages","page_versions","bookings","auth_sessions","blog_posts"])
    console.log(t, db.prepare("SELECT COUNT(*) n FROM " + t).get().n);
  db.close();
'
```

## ۳. بازیابی

```bash
systemctl stop nimkat-api   # یا توقف فرآیند node
mkdir -p /var/lib/nimkat-data && cp /backup/.../nimkat.db /var/lib/nimkat-data/nimkat.db
rm -f /var/lib/nimkat-data/nimkat.db-wal /var/lib/nimkat-data/nimkat.db-shm
systemctl start nimkat-api
curl -s http://127.0.0.1:8000/api/classes | head -c 80   # پاسخ JSON = بازیابی موفق
```

- اگر `NIMKAT_SETTINGS_KEY` از زمان backup تغییر کرده باشد، تنظیمات رمزشدهٔ سرویس‌ها (پرداخت/اسکنر) خوانده نمی‌شوند — کلید را **جدا از دیتابیس** پشتیبان‌گیری و هرگز عوض نکنید.
- فایل‌های آپلودی ویرایشگر/رسانه و مادهٔ آموزشی نیز در پوشهٔ داده ذخیره می‌شوند؛ پوشهٔ `NIMKAT_DATA_DIR` را به‌طور کامل پشتیبان بگیرید (دیتابیس + رسانه‌ها).

## ۴. برنامهٔ پیشنهادی (برای مالک — اجرا پس از استقرار)

- **دوره:** روزانه (پیشنهادی)، نگهداری ۱۴ نسخهٔ اخیر.
- **محل:** خارج از همان دیسک سرور (شیء انباری/S3-compatible یا دیسک دوم)؛ فایل شامل دادهٔ کاربران است — رمزنگاری انتقال و نگهداری الزامی.
- **آزمون دوره‌ای:** ماهانه یک restore کامل روی محیط آزمایشی + integrity_check + smoke ورود.
- الزام فوق در این RC **مستند** است و تا استقرار واقعی، اجرای خودکار آن وجود ندارد (محدودیت صریح).
