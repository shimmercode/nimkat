# UPGRADE-ROLLBACK — ارتقا و بازگشت نسخه

## ۱. رویهٔ ارتقای ایمن

```bash
# ۰) بکاپ پیش از ارتقا — الزامی
NIMKAT_BACKUP_KEY=$(cat /root/nimkat-backup-key) node <release>/backend/scripts/backup.js backup /var/lib/nimkat/data /var/backups/pre-upgrade-$(date +%F).enc

# ۱) نسخهٔ جدید را کنار نسخهٔ فعلی استخراج کنید (هرگز in-place پاک نکنید)
unzip nimkat-final-delivery-1.1.0.zip -d /opt/nimkat/
cd /opt/nimkat/nimkat-final-delivery-1.1.0

# ۲) env را از نسخهٔ قبلی کپی کنید (فایل .envها خارج از ZIP هستند)
cp /opt/nimkat/nimkat-final-delivery-1.0.0/backend/.env backend/.env
cp /opt/nimkat/nimkat-final-delivery-1.0.0/frontend/.env frontend/.env

# ۳) نصب و بیلد
cd backend && npm ci && cd ../frontend && npm ci && npx next build

# ۴) چرخش سرویس‌ها به دایرکتوری جدید (مسیر ExecStart در systemd را عوض کنید) و restart
systemctl restart nimkat-api nimkat-web

# ۵) تأیید سلامت
curl -s http://127.0.0.1:8000/api/health && curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/
```

## ۲. Migration در ارتقا

Migrationها idempotent و در زمان بوت اجرا می‌شوند (`CREATE TABLE IF NOT EXISTS` + پرچم‌های schema). اگر ارتقا اسکیمای جدید داشته باشد، در نخستین بوت اعمال می‌شود و بوت دوم تغییر دیگری نمی‌دهد. **جهت ارتقا فقط جلو است؛ downgrade مهاجرت‌های destructive وجود ندارد** — بازگشت = restore بکاپ پیش از ارتقا.

## ۳. بازگشت به نسخهٔ قبلی (Rollback)

```bash
systemctl stop nimkat-api nimkat-web
# دیتای فعلی را نگه دارید
mv /var/lib/nimkat/data /var/lib/nimkat/data.upgraded-$(date +%F)
# بازگشت داده به نقطهٔ پیش از ارتقا
NIMKAT_BACKUP_KEY=$(cat /root/nimkat-backup-key) node /opt/nimkat/nimkat-final-delivery-1.0.0/backend/scripts/backup.js restore /var/backups/pre-upgrade-YYYY-MM-DD.enc /var/lib/nimkat/data
# systemd را به نسخهٔ قبلی برگردانید (ExecStart مسیر قدیمی) و start
systemctl start nimkat-api nimkat-web
curl -s http://127.0.0.1:8000/api/health
```

## ۴. قواعد پشتیبانی‌شده

- ارتقای N → N+1 (یک نسخه) تست‌شده است؛ پرش چندنسخه‌ای از مسیر بکاپ/restore می‌گذرد نه از migration chain.
- هرگز `NIMKAT_SETTINGS_KEY` را هنگام ارتقا عوض نکنید — secrets Integrations با همان کلید رمز شده‌اند؛ تغییر کلید = ازدست‌رفتن تنظیمات سرویس‌ها (باید مجدداً در پنل ثبت شوند).
- `node_modules` و `.next` جزو ZIP نیستند — روی هر نسخه از صفر `npm ci` + build اجرا کنید (قابل تکرار و امن).
