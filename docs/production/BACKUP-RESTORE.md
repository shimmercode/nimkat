# BACKUP-RESTORE — پشتیبان‌گیری و بازیابی

> ابزار رسمی: `backend/scripts/backup.js`. اثبات واقعی: بکاپ/restore در مأموریت‌های Stress و Release با integrity ok اجرا شده است.

## ۱. چه چیزی پشتیبان می‌شود؟

- **دیتابیس SQLite کامل** (`nimkat.db` + checkpoint WAL) — همهٔ داده‌ها: کاربران، bookings، ledger مالی، secrets رمزنگاری‌شدهٔ Integrations، صفحات CMS.
- **فایل‌های دایرکتوری داده** شامل رسانه‌های editor و materials (`editor-media/` و …) — بسته به دایرکتوری ورودی؛ اگر `NIMKAT_DATA_DIR` را می‌دهید، همهٔ فایل‌های کاربران هم داخل بسته می‌آیند.

## ۲. تهیهٔ بکاپ

```bash
# پیش‌نیاز: یک کلید ۶۴-hex؛ فقط یک بار بسازید و در جای امن نگه دارید (گم‌شدن کلید = بکاپ بی‌ارزش)
openssl rand -hex 32 > /root/nimkat-backup-key && chmod 600 /root/nimkat-backup-key

# بکاپ (دایرکتوری داده → فایل رمزنگاری‌شده AES-256-GCM):
NIMKAT_BACKUP_KEY=$(cat /root/nimkat-backup-key) \
  node /opt/nimkat/nimkat-final-delivery-1.0.0/backend/scripts/backup.js \
  backup /var/lib/nimkat/data /var/backups/nimkat-$(date +%F-%H%M).enc
```

**خروجی مورد انتظار:** `{"bytes":<n>,"created":true}` — در تست واقعی: 1,097,728 بایت، مدت <۱s برای DB ~۱.۱MB.
**بررسی موفقیت:** فایل .enc با مجوز 600 ساخته شده و `ls -la` آن را نشان می‌دهد. **مجوز فایل .enc حتماً 600 بماند.**

## ۳. بازیابی (Restore)

```bash
NIMKAT_BACKUP_KEY=$(cat /root/nimkat-backup-key) \
  node /opt/nimkat/nimkat-final-delivery-1.0.0/backend/scripts/backup.js \
  restore /var/backups/nimkat-2026-12-07-1200.enc /var/lib/nimkat/data-restored
```

**خروجی مورد انتظار:** `{"restored":true,"integrity":"ok"}`
**سپس:** سرویس را روی دایرکتوری بازیابی‌شده بچرخانید:

```bash
systemctl stop nimkat-api nimkat-web
mv /var/lib/nimkat/data /var/lib/nimkat/data.broken-$(date +%F)
mv /var/lib/nimkat/data-restored /var/lib/nimkat/data
systemctl start nimkat-api nimkat-web
curl -s http://127.0.0.1:8000/api/health        # انتظار: {"ok":true,...}
```

**صحت‌سنجی بازیابی:** ورود مجدد کاربر (Login کار می‌کند چون auth_sessions در همان DB است)، شمار رکوردها با قبل برابر، ledger جمعِ هر حساب با قبل برابر.

## ۴. زمان‌بندی (cron)

```cron
# /etc/cron.d/nimkat-backup  — روزانه 03:30
# نکته: کلید در /root نیست چون خط cron با کاربر nimkat اجرا می‌شود و /root برایش خواندنی نیست؛
# مسیر درست: /etc/nimkat/backup.key با مجوز 640 root:nimkat (جزئیات: UBUNTU-22.04-DEPLOYMENT-PLAN.md بخش۷).
30 3 * * * nimkat NIMKAT_BACKUP_KEY=$(cat /etc/nimkat/backup.key) node /opt/nimkat/nimkat-final-delivery-1.0.0/backend/scripts/backup.js backup /var/lib/nimkat/data /var/backups/nimkat-$(date +\%F).enc
# نگه‌داری ۳۰ روز (قابل تنظیم توسط مالک) — با گارد اعتبار بکاپ امروز: UBUNTU-22.04-DEPLOYMENT-PLAN.md بخش۷
15 4 * * * root find /var/backups -name 'nimkat-*.enc' -mtime +30 -delete
```

## ۵. رفتار خرابی

- **بکاپ ناقص/خراب (truncate):** restore با «Unsupported state or unable to authenticate data» رد می‌شود و **هیچ دیتای نیمه‌بازیابی‌شده‌ای روی دیسک نمی‌نویسد** — fail-closed (تست واقعی شد).
- **DB فساد:** بوت سرور با SqliteError صریح متوقف می‌شود؛ مسیر ریکاوری = restore آخرین بکاپ سالم.
- **RPO/RTO:** در محیط فعلی تعریف‌نشده — به‌عنوان تصمیم مالک ثبت شده (پیشنهاد فنی: RPO=24h با cron روزانه، RTO<۱۵ دقیقه با این رویه؛ اما مالک باید به‌صورت رسمی تعیین کند).
