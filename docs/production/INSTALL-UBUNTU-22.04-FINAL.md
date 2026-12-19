# راهنمای نصب نهایی Nimkat روی Ubuntu 22.04 LTS — بستهٔ Release `145a3cc`

> **تاریخ:** ۲۰۲۶-۱۲-۱۹ · **نسخهٔ سند:** ۱.۱ — اصلاح موانع اجرایی پیش از تحویل (Secret Generation · Bootstrap مدیر · مالکیت Runtime) · **دامنهٔ هدف:** `mynimkat.com` · **سرور:** ParsPack irVPS5-Linux (4vCPU/8GB/100GB SSD)
> **بستهٔ مرجع:** `dist/nimkat-release-145a3cc.zip` · SHA-256 `c6099046051b2d8aafed40b7dea55c25988c8edb73989c2a6b598d6ffc3df6ac` (۴۹٬۸۳۴٬۳۶۹ بایت، ۱۰۲۲ فایل)
> **manifest فایل‌به‌فایل:** `dist/nimkat-release-145a3cc.SHA256SUMS.txt` (۱۰۲۲ فایل، تک‌تک تأییدشده)
> **پیشوند داخل بسته:** `nimkat-release-145a3cc/` · **کامیت:** `145a3cc` (پدر: `2641ae2`)
>
> **تغییرات این نسخه نسبت به راهنمای قبلی (همه در همین سند اعمال شده):**
> 1. **تولید Secret:** دو کلید با دو فرمان مستقل + placeholderهای «متفاوت» + مونتاژ بدون نمایش مقدار + بخش «اعتبارسنجی اجباری» (غیرخالی/۶۴هگز/متفاوت) — یک دستور واحد دیگر نمی‌تواند هر دو را یکسان کند.
> 2. **Bootstrap مدیر:** رفع Deadlock «بدون Kavenegar ورود ممکن نیست» با مکانیزم یک‌بارمصرف، فقط-محلی، بدون endpoint عمومی (بخش ۷).
> 3. **مالکیت Runtime:** `.next` باید متعلق به کاربر `nimkat` باشد (اثبات: شکست image-optimizer بدون آن)؛ `.env` فرانت بدون secret و فقط‌خواندنی برای سرویس؛ `UMask=0077` در systemd.
> 4. اعتبارسنجی manifest به **پس از استخراج** منتقل شد (پیش از استخراج فایلی وجود ندارد).
>
> **قانون شفافیت:** هیچ بخشی از این راهنما روی سرور واقعی اجرا نشده است (دسترسی SSH وجود ندارد). بخش‌های ✅ در سندباکس **اجرا و آزموده** شده‌اند؛ بخش‌های ⏳ فقط **بازبینی** شده‌اند و اجرای واقعی با چک‌لیست بخش ۱۱ تأیید می‌شود. هیچ نتیجه‌ای از سندباکس به‌عنوان نصب موفق روی سرور گزارش نمی‌شود.

---

## فهرست

| # | بخش |
|---|---|
| ۱ | پیش‌نیازها |
| ۲ | دریافت و راستی‌آزمایی بستهٔ Release |
| ۳ | استخراج و راستی‌آزمایی manifest |
| ۴ | فایل‌های Environment (تولید مستقل Secretها — `mynimkat.com`) |
| ۵ | نصب وابستگی‌ها |
| ۶ | بیلد فرانت‌اند و مالکیت `.next` |
| ۷ | اجرای اولیه، حساب مدیر و **Bootstrap یک‌بارمصرف** |
| ۸ | سرویس‌های systemd |
| ۹ | Nginx و HTTPS (دو فاز) |
| ۱۰ | فایروال، امنیت و مجوزها |
| ۱۱ | گیت‌های پس از نصب (Health/Readiness/رفتارهای fail-closed) |
| ۱۲ | سرویس‌های خارجی (Kavenegar / Zarinpal / ClamAV / Skyroom / Ollama) |
| ۱۳ | Backup / Restore / Rollback |
| — | پیوست: تطبیق با مستندات موجود + شفافیت تست‌ها |

---

## ۱. پیش‌نیازها ✅ (تحلیل + اجرا در سندباکس)

| پیش‌نیاز | نسخه/مقدار | بررسی |
|---|---|---|
| سیستم‌عامل | Ubuntu 22.04 LTS 64-bit (glibc 2.35 ≥ حداقل Node22) | `lsb_release -a` |
| Node.js | **22.x** (تست‌شده: 22.22.3) — پیش‌فرض apt (v12) کافی نیست | `node --version` |
| npm | 10.x (همراه Node 22) | `npm --version` |
| unzip / curl / OpenSSL / python3 | هر نسخه استاندارد (python3 برای اعتبارسنجی Secret در بخش ۴) | `unzip -v` · `curl --version` · `openssl version` · `python3 --version` |
| بسته‌های سیستمی | `nginx` (1.18)، `certbot`، `ufw`، `build-essential` | بخش ۱ |
| منابع | 4vCPU/8GB/100GB (مصرف واقعی ~550–750MB RAM و ~2GB دیسک) | — |

```bash
sudo apt-get update
sudo apt-get install -y unzip curl ca-certificates build-essential python3 \
  nginx certbot python3-certbot-nginx ufw

# Node.js 22 از NodeSource (پیش‌فرض Ubuntu = v12 → قدیمی)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node --version   # انتظار: v22.x
```

**کاربر سرویس و مسیرها:**
```bash
sudo useradd --system --create-home --home-dir /var/lib/nimkat \
  --shell /usr/sbin/nologin nimkat
sudo mkdir -p /var/lib/nimkat/data /var/backups/nimkat /etc/nimkat
sudo chown -R nimkat:nimkat /var/lib/nimkat /var/backups/nimkat
sudo chmod 750 /var/lib/nimkat/data
sudo chmod 700 /var/backups/nimkat
sudo chown root:nimkat /etc/nimkat && sudo chmod 750 /etc/nimkat
sudo install -o nimkat -g nimkat -m 640 /dev/null /var/log/nimkat-backup.log
# کلید بکاپ — حتماً «جدا» از NIMKAT_SETTINGS_KEY (خودِ ابزار برابری را رد می‌کند):
sudo sh -c 'umask 077; openssl rand -hex 32 > /etc/nimkat/backup.key'
sudo chown root:nimkat /etc/nimkat/backup.key && sudo chmod 640 /etc/nimkat/backup.key
```

---

## ۲. دریافت و راستی‌آزمایی بستهٔ Release ✅ (در سندباکس اجرا شده)

```bash
# روی سرور (از کانال تحویل امن مالک):
sha256sum nimkat-release-145a3cc.zip
# انتظار:
# c6099046051b2d8aafed40b7dea55c25988c8edb73989c2a6b598d6ffc3df6ac  nimkat-release-145a3cc.zip
unzip -t nimkat-release-145a3cc.zip    # انتظار: No errors detected
```

- ✅ سلامت آرشیو و هش بالا در سندباکس تأیید شد.
- ⚠️ اگر هش مطابقت نداشت: **توقف کامل**؛ بسته را دوباره دریافت کنید. هرگز بستهٔ بی‌هش را نصب نکنید.
- محتوا = تمام فایل‌های tracked در کامیت `145a3cc` به‌جز `releases/` (export-ignore) و یک لاگ evidence. **بدون `.env` واقعی، بدون دیتابیس، بدون لاگ، بدون secret.**

---

## ۳. استخراج و راستی‌آزمایی manifest ✅

```bash
sudo mkdir -p /opt/nimkat && cd /opt/nimkat
sudo unzip /path/to/nimkat-release-145a3cc.zip
cd /opt/nimkat/nimkat-release-145a3cc

# بررسی ساختار
test -f backend/src/server.js && test -f frontend/package.json && test -f .env.example && echo STRUCTURE-OK
find . -name ".env" -o -name "*.db" -o -name "*.log" | wc -l     # انتظار: 0

# manifest فایل‌به‌فایل (فقط پس از استخراج معنا دارد):
sha256sum -c /path/to/nimkat-release-145a3cc.SHA256SUMS.txt --quiet && echo MANIFEST-OK
# انتظار: MANIFEST-OK  (۱۰۲۲ فایل؛ هر فایل غلط → توقف و دریافت مجدد)
```

- ✅ هر سه بررسی در سندباکس روی همین بسته اجرا شد.

---

## ۴. فایل‌های Environment — تولید مستقل Secretها ✅ (دستورها در سندباکس اجرا و اعتبارسنجی شد)

> **قواعد الزامی:**
> - `NIMKAT_SECRET` و `NIMKAT_SETTINGS_KEY` با **دو فرمان مستقل** تولید می‌شوند؛ هیچ دستور واحدی هر دو را نمی‌سازد و placeholderهای دو خط **متفاوت**‌اند تا جایگزینی اشتباه ساختاراً ناممکن باشد.
> - **هیچ مقداری چاپ نمی‌شود** — نه در stdout، نه در لاگ، نه در Git، نه در گزارش؛ فقط در فایل `.env` (مالک root، مجوز 600).
> - مرحلهٔ **اعتبارسنجی اجباری** پس از نوشتن، هر دو مقدار را چک می‌کند: غیرخالی · دقیقاً ۶۴ هگز · **متفاوت** · و برابرنبودن کلید بکاپ. ناموفق = توقف.
> - `set -x` را در این پوسته فعال **نکنید**.

```bash
cd /opt/nimkat/nimkat-release-145a3cc

# --- گام ۱: سه تولید مستقل و جداگانه (سه فرمان؛ هر کدام یک random مستقل) ---
sudo install -d -m 700 -o root -g root /run/nimkat-gen
sudo sh -c 'umask 077; openssl rand -hex 32 > /run/nimkat-gen/secret'
sudo sh -c 'umask 077; openssl rand -hex 32 > /run/nimkat-gen/settings'
sudo sh -c 'umask 077; openssl rand -hex 32 > /run/nimkat-gen/backup'

# --- گام ۲: نوشتن backend/.env با placeholderهای «متفاوت» (بدون هیچ مقداری) ---
sudo tee backend/.env >/dev/null <<'EOF'
NODE_ENV=production
PORT=8000
BIND_HOST=127.0.0.1
NIMKAT_DATA_DIR=/var/lib/nimkat/data
NIMKAT_SECRET=__NIMKAT_SECRET__
NIMKAT_SETTINGS_KEY=__NIMKAT_SETTINGS_KEY__
PUBLIC_SITE_URL=https://mynimkat.com
SITE_URL=https://mynimkat.com
APP_ORIGINS=https://mynimkat.com
COOKIE_SECURE=true
COOKIE_SAME_SITE=lax
COOKIE_PARTITIONED=false
TRUST_PROXY=1
NIMKAT_CLAMD_HOST=127.0.0.1
NIMKAT_CLAMD_PORT=3310
OLLAMA_URL=http://127.0.0.1:11434
EOF

# --- گام ۳: مونتاژ با python — هر placeholder از فایل «خودش»؛ مقادیر نه در argv نه در stdout ---
sudo python3 - <<'PY'
from pathlib import Path
sec = Path('/run/nimkat-gen/secret').read_text().strip()
key = Path('/run/nimkat-gen/settings').read_text().strip()
if not (len(sec) == 64 and len(key) == 64 and sec.islower() and key.islower() and sec != key):
    raise SystemExit('SECRET-GENERATION-FAILED: values invalid or equal')
text = Path('backend/.env').read_text()
if '__NIMKAT_SECRET__' not in text or '__NIMKAT_SETTINGS_KEY__' not in text:
    raise SystemExit('PLACEHOLDER-MISSING')
text = text.replace('__NIMKAT_SECRET__', sec).replace('__NIMKAT_SETTINGS_KEY__', key)
if '__NIMKAT_' in text:
    raise SystemExit('PLACEHOLDER-LEFTOVER')
Path('backend/.env').write_text(text)
print('ENV-WRITTEN (values not shown)')
PY
sudo chown root:root backend/.env && sudo chmod 600 backend/.env

# --- گام ۴: اعتبارسنجی اجباری (غیرخالی · ۶۴هگز · متفاوت · کلید بکاپ جدا) ---
sudo python3 - <<'PY'
import re, pathlib, sys
text = pathlib.Path('backend/.env').read_text()
vals = dict(re.findall(r'^(NIMKAT_SECRET|NIMKAT_SETTINGS_KEY)=([0-9a-f]{64})$', text, re.M))
s, k = vals.get('NIMKAT_SECRET', ''), vals.get('NIMKAT_SETTINGS_KEY', '')
backup = pathlib.Path('/etc/nimkat/backup.key').read_text().strip()
ok = (len(s) == 64 and len(k) == 64 and s != k
      and re.fullmatch(r'[0-9a-f]{64}', backup) is not None and backup != k)
print('SECRETS-OK' if ok else 'SECRETS-INVALID')
sys.exit(0 if ok else 1)
PY
# انتظار: SECRETS-OK   — در غیر این صورت متوقف شوید و گام ۱ را تکرار کنید.

# --- گام ۵: پاک‌سازی فایل‌های میانی (بدون چاپ مقدار) ---
sudo shred -u /run/nimkat-gen/secret /run/nimkat-gen/settings /run/nimkat-gen/backup 2>/dev/null \
  || sudo rm -f /run/nimkat-gen/secret /run/nimkat-gen/settings /run/nimkat-gen/backup
sudo rm -rf /run/nimkat-gen
```

**frontend/.env (بدون هیچ secret — فقط URL/پورت):**
```bash
sudo tee frontend/.env >/dev/null <<'EOF'
BACKEND_INTERNAL_PORT=8000
API_INTERNAL_URL=http://127.0.0.1:8000
NEXT_TELEMETRY_DISABLED=1
SITE_URL=https://mynimkat.com
PUBLIC_SITE_URL=https://mynimkat.com
EOF
# مجوز ویژه: next start این فایل را «خودش» می‌خواند (بدون آن خطای EACCES در هر بوت)؛
# چون فقط URL/پورت دارد و هیچ secret نیست، فقط‌خواندنی برای سرویس کافی است:
sudo chown root:nimkat frontend/.env && sudo chmod 640 frontend/.env
```

**نکات الزامی:**
- `SITE_URL` باید **https** باشد وگرنه `/rss.xml` با 503 صریح رد می‌کند (fail-closed).
- `COOKIE_SECURE=false` در production با **خطای صریح بوت** رد می‌شود (آزموده: `Production auth requires Secure cookies.`).
- `NIMKAT_AUTO_LISTEN` در production ست نشود. خطوط کامنت‌شدهٔ `.env.example` را uncomment و مقداردار کنید.
- **مدل مجوزها:** `backend/.env` = `600 root:root` (secret دارد؛ خودِ node هرگز آن را نمی‌خواند — systemd به‌عنوان root تزریق می‌کند) · `frontend/.env` = `640 root:nimkat` (بدون secret؛ Next خودش می‌خواند) · `chmod -R` باز کردنِ نوشتنِ source/`.env` ممنوع است.
- اگر سایت در iframe جاسازی شود: `COOKIE_SAME_SITE=none` + `COOKIE_PARTITIONED=true` (تصمیم مالک).
- **هرگز** `NIMKAT_SECRET`/`NIMKAT_SETTINGS_KEY`/کلید بکاپ را در چت، تیکت یا Git نفرستید.

---

## ۵. نصب وابستگی‌ها ✅ (در سندباکس از همین ZIP اجرا شده)

```bash
cd /opt/nimkat/nimkat-release-145a3cc/backend
sudo npm ci --no-audit --no-fund          # ✅ انتظار: added ~78 packages
cd ../frontend
sudo npm ci --no-audit --no-fund          # ✅ انتظار: added ~125 packages
node -e "require('better-sqlite3'); console.log('sqlite OK')"   # ✅ 13.0.3 از prebuild، بدون کامپایل
```

- ✅ بدون خطای gyp (باینری `prebuilds/` داخل تاریخچه npm). `build-essential`+`python3` کلاه‌ایمنی‌اند.
- نصب/بیلد با root؛ **درخت کد و `node_modules` باقی‌مانده root:root فقط‌خواندنی** برای سرویس (آزموده: نوشتن توسط `nimkat` رد می‌شود).

---

## ۶. بیلد فرانت‌اند و مالکیت `.next` ✅ (در سندباکس اجرا شده — این بخش یکی از اصلاحات مانع است)

**نکته:** بک‌اندِ موقتِ مرحلهٔ بیلد باید بالا باشد تا صفحات SSR به API برسند؛ مسیرها مطلق و PID صریح:

```bash
cd /opt/nimkat/nimkat-release-145a3cc/backend
set -a && . ./.env && set +a
node src/server.js > /tmp/nimkat-build-api.log 2>&1 &
API_PID=$!
sleep 3
curl -sf http://127.0.0.1:8000/api/health || { echo "API UP نشد"; tail -20 /tmp/nimkat-build-api.log; kill $API_PID; exit 1; }

cd /opt/nimkat/nimkat-release-145a3cc/frontend
set -a && . ./.env && set +a
npx next build
BUILD_RC=$?

kill "$API_PID" 2>/dev/null || true
wait "$API_PID" 2>/dev/null || true
[ $BUILD_RC -eq 0 ] && echo "BUILD OK" || { echo "BUILD FAILED rc=$BUILD_RC"; exit 1; }

# ★ الزامی (اصلاح مالکیت): فقط‌نوشتنی‌بودنِ cache برای سرویس — بدون این خط،
#   image-optimizer با EACCES روی .next/cache/images شکست می‌خورد (در سندباکس اثبات شد):
sudo chown -R nimkat:nimkat /opt/nimkat/nimkat-release-145a3cc/frontend/.next
```

**مدل مالکیت (آزموده در سندباکس با کاربر واقعی `nimkat`):**

| مسیر | مالک/مجوز | دلیل |
|---|---|---|
| `/opt/nimkat/nimkat-release-145a3cc/` (کد + `node_modules`) | `root:root` · `755/644` | سرویس فقط بخواند؛ نوشتن source ممنوع (آزموده: `Permission denied`) |
| `frontend/.next` | `nimkat:nimkat` · پس از build | `next start` باید `.next/cache/**` (تصاویر، turbopack) را بنویسد |
| `frontend/.env` | `root:nimkat` · `640` | بدون secret؛ Next خودش می‌خواند؛ نوشتن ممنوع |
| `backend/.env` | `root:root` · `600` | secret دارد؛ node مستقیم نمی‌خواند |
| `/var/lib/nimkat/data` | `nimkat:nimkat` · `750` | تنها مسیر نوشتن پایدار بک‌اند |

---

## ۷. اجرای اولیه، حساب مدیر و Bootstrap یک‌بارمصرف ✅ (بوت production + دریل سرتاسری در سندباکس)

### ۷.۱ نخستین بوت
```bash
cd /opt/nimkat/nimkat-release-145a3cc/backend
set -a && . ./.env && set +a
node src/server.js
# انتظار: «Nimkat API listening on http://127.0.0.1:8000»
```
- ✅ نخستین بوت روی دیتای خالی: جدول‌ها (در این نسخه: **۱۱۴**) + seed (کاربر مدیر `09120000000` با نقش admin، کلاس‌ها، مقالات) خودکار ساخته می‌شود؛ migration idempotent و ری‌استارت امن (آزموده: `10:114` قبل/بعد ری‌استارت برابر).
- **گرهٔ حل‌شده:** در production بدون Kavenegar، درخواست OTP با **503 صریح** (`SMS_UNAVAILABLE`) رد می‌شود (آزموده) — یعنی تا تنظیم پیامک «هیچ» راه ورود به پنل نیست و تنظیم Kavenegar خودش نیازمند ورود است → **Deadlock**. راه‌حل: بخش ۷.۲.

### ۷.۲ Bootstrap یک‌بارمصرف مدیر (فقط-محلی)

> **طراحی (هیچ endpoint عمومی جدیدی وجود ندارد):**
> - فقط با shell محلیِ خودِ سرور و از مسیر env بارگذاری‌شده اجرا می‌شود (بدون دسترسی سرور = بدون bootstrap).
> - **توکن ثابت/ازپیش‌تعیین‌شده ندارد:** هر بار سه توکن تصادفی ۳۲بایتی برای یک نشست admin ساخته می‌شود.
> - **یک‌بارمصرف:** نخستین درخواست احرازشدهٔ موفق، وضعیت را به `consumed` می‌برد، مقادیر کوکی را از دیسک پاک می‌کند و رویداد را **بدون هیچ secret** در لاگ سرویس ثبت می‌کند.
> - **غیرفعال‌شدن پس از موفقیت:** به‌محض `enabled=true` شدن پیامک (Kavenegar)، فرمان `issue` برای همیشه رد می‌شود.
> - هرگز OTP جعلی نمی‌سازد و جریان ورود عمومی را دست نمی‌زند (آزموده: OTP همچنان 503).
> - فایل وضعیت: `NIMKAT_DATA_DIR/bootstrap.json` با مجوز **600** (خواندن فقط root/nimkat).

**دستورالعمل دقیق:**

```bash
# (الف) اجرا — env بارگذاری‌شده، با دسترسی محلی سرور:
cd /opt/nimkat/nimkat-release-145a3cc/backend
set -a && . ./.env && set +a
node scripts/bootstrap-admin.js issue
# خروجی: JSON با file و accessExpires — «هیچ مقدار کوکی چاپ نمی‌شود».
# رویداد نیز در همان ترمینال/لاگ: [auth] admin-bootstrap issued user=10

# (ب) خواندن مقادیر کوکی — فقط روی همین سرور:
sudo cat /var/lib/nimkat/data/bootstrap.json
# ⚠️ این مقادیر یک‌بارمصرف و کوتاه‌عمرند: فقط در همین ترمینال SSH بمانند؛
#    در چت/تیکت/گزارش/Git کپی نشوند.

# (پ) در مرورگر (روی رایانهٔ خودتان) — DevTools → Application → Cookies → دامنهٔ https://mynimkat.com:
#    nk_access  → Value:«access»   Path=/api         HttpOnly ✓ Secure ✓ SameSite=Lax
#    nk_refresh → Value:«refresh»  Path=/api/auth    HttpOnly ✓ Secure ✓ SameSite=Lax
#    nk_csrf    → Value:«csrf»     Path=/            Secure ✓ SameSite=Lax   (HttpOnly ندارد)
#    سپس: رفرش پنل مدیریت → ورود موفق به‌عنوان admin (نشست ۲۴ساعت معتبر).

# (ت) تنظیمات لازم پنل، به‌ترتیب:
#    1) Integrations → پیامک: enabled=true + API Key + الگوی OTP (Kavenegar)
#    2) تغییر شمارهٔ admin از 09120000000 به شمارهٔ واقعی مالک (پنل کاربران)
#    3) Integrations → درگاه: merchantId + sandbox=false (Zarinpal)
# (ث) وضعیت و غیرفعال‌شدن:
node scripts/bootstrap-admin.js status
# پس از فعال‌شدن پیامک: issue دیگر همیشه رد می‌شود (BOOTSTRAP_DISABLED) — مکانیزم تمام‌شده.
# ورودهای بعدی: جریان عادی OTP (بدون devCode در production).
```

- **بازیابی (قبل از فعال‌شدن پیامک):** اگر توکن گم شد/مصرف شد و هنوز Kavenegar وصل نیست، دوباره `issue` بزنید — نشست قبلی باطل و نشست تازه صادر می‌شود (هرگز دو نشست bootstrap هم‌زمان زنده نیست). پس از فعال‌شدن پیامک این بازیابی هم برای همیشه می‌بندد.
- **امنیت فایل:** `bootstrap.json` داخل دیتای رمزنگاری‌شدهٔ بکاپ قرار دارد؛ پس از مصرف، توکن‌ها از آن حذف می‌شوند (آزموده).
- ✅ دریل سرتاسری اجراشده: `issue` → `GET /api/auth/me` با کوکی‌ها = **200 role=admin** → `status` = `consumed` + `hasPendingCookieValues:false` → خط `[auth] admin-bootstrap consumed` در لاگ (بدون secret) → OTP عمومی همچنان **503**.

---

## ۸. سرویس‌های systemd ⏳ (الگوی بازبینی‌شده — اجرای واقعی روی سرور)

```ini
# /etc/systemd/system/nimkat-api.service
[Unit]
Description=Nimkat API
After=network.target

[Service]
Type=simple
User=nimkat
Group=nimkat
WorkingDirectory=/opt/nimkat/nimkat-release-145a3cc/backend
EnvironmentFile=/opt/nimkat/nimkat-release-145a3cc/backend/.env
ExecStart=/usr/bin/node src/server.js
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
UMask=0077

[Install]
WantedBy=multi-user.target
```

```ini
# /etc/systemd/system/nimkat-web.service
[Unit]
Description=Nimkat Web
After=network.target nimkat-api.service
Requires=nimkat-api.service

[Service]
Type=simple
User=nimkat
Group=nimkat
WorkingDirectory=/opt/nimkat/nimkat-release-145a3cc/frontend
EnvironmentFile=/opt/nimkat/nimkat-release-145a3cc/frontend/.env
ExecStart=/usr/bin/npx next start --hostname 127.0.0.1 --port 3000
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
UMask=0077

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now nimkat-api nimkat-web
sudo systemctl status nimkat-api nimkat-web --no-pager
curl -s http://127.0.0.1:8000/api/health
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/
```

- **نکات مالکیت (مطابق بخش ۶):** `EnvironmentFile` توسط فرآیند root خوانده می‌شود **قبل از** پایین‌آوردن به `nimkat` → سرویس به env دسترسی دارد بدون خواندن فایل‌های `600` · `.next` از قبل `nimkat:nimkat` است (بخش ۶) · `UMask=0077` باعث می‌شود دیتابیس/WAL/SHM و فایل‌های runtime با مجوز 600/700 ساخته شوند.
- پورت‌های 8000/3000 فقط روی `127.0.0.1` (دفاع در عمق — پشت nginx).
- چرخش لاگ: journald با `SystemMaxUse=200M` در `/etc/systemd/journald.conf`.
- ⚠️ `systemd` در سندباکس موجود نیست — `nginx -t` و `systemctl` در اولین نصب مالک تأیید می‌شوند؛ **رفتار `next start`/`node` با کاربر `nimkat` و مالکیت‌های بالا در سندباکس با کاربر واقعی `nimkat` آزموده شد** (بخش ۶).

---

## ۹. Nginx و HTTPS (دو فاز) ⏳ (lint ساختاری شده؛ `nginx -t` واقعی = سرور)

> ترتیب الزامی: **DNS (رکوردها به IP سرور) → فاز۱ HTTP-only** (بدون `ssl_certificate` → اولین `nginx -t` هرگز به گواهی وابسته نیست) → **certbot** → **فاز۲ HTTPS** → تمدید خودکار.
> `server_name` همه‌جا `mynimkat.com` است؛ سینتکس `listen 443 ssl http2` (سازگار nginx 1.18 اوبونتو 22.04 — دستور جدید `http2 on;` را استفاده نکنید).

### گام ۱ — فاز۱ (فقط HTTP)
```bash
sudo mkdir -p /var/www/certbot
sudo nano /etc/nginx/sites-available/nimkat     # ← بلوک زیر
sudo ln -sf /etc/nginx/sites-available/nimkat /etc/nginx/sites-enabled/nimkat
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx     # انتظار: syntax is ok
```
```nginx
server {
    listen 80;
    listen [::]:80;
    server_name mynimkat.com www.mynimkat.com;
    server_tokens off;

    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### گام ۲ — صدور گواهی (فقط پس از پاسخ‌دادن DNS)
```bash
sudo certbot certonly --webroot -w /var/www/certbot \
  -d mynimkat.com -d www.mynimkat.com --agree-tos -m OWNER-EMAIL --non-interactive
```

### گام ۳ — فاز۲ (HTTPS کامل)
```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

# HTTP: ACME + ریدایرکت
server {
    listen 80;
    listen [::]:80;
    server_name mynimkat.com www.mynimkat.com;
    server_tokens off;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 301 https://$host$request_uri; }
}

# HTTPS
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name mynimkat.com www.mynimkat.com;
    server_tokens off;

    ssl_certificate     /etc/letsencrypt/live/mynimkat.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mynimkat.com/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    client_max_body_size 6m;          # بیشینهٔ واقعی: آپلود تصویر 5MB

    # SSE (realtime): /api/events
    location /api/events {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }

    # API
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
        proxy_send_timeout 60s;
    }

    # Next.js
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
```bash
sudo nginx -t && sudo systemctl reload nginx
sudo systemctl enable --now certbot.timer
sudo certbot renew --dry-run     # انتظار: simulated renewal succeeded
```

**نکات:** realtime این پروژه **SSE است نه WebSocket** (پاس `Connection ""` + `proxy_buffering off` الزامی؛ `map` در همین فایل و در context `http` معتبر است) · gzip در nginx **فعال نشود** · CSP از لایهٔ Next می‌آید (بخش ۱۱).

---

## ۱۰. فایروال، امنیت و مجوزها ⏳ (چک‌لیست اجرا روی سرور)

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable && sudo ufw status verbose
# پورت 8000/3000 هرگز allow نمی‌شوند (فقط localhost + bind محلی)
```

- [ ] SSH: `PermitRootLogin no` · `PasswordAuthentication no` (کلید) · `MaxAuthTries 3` (+ fail2ban تصمیم مالک)
- [ ] مجوزها (همه بر پایهٔ بخش‌های ۴ و ۶):
  - `backend/.env` → `600 root:root` · `frontend/.env` → `640 root:nimkat`
  - درخت کد + `node_modules` → `root:root` فقط‌خواندنی برای سرویس (آزموده)
  - `frontend/.next` → `nimkat:nimkat` (پس از هر build؛ آزموده الزامی است)
  - `/var/lib/nimkat/data` → `750 nimkat:nimkat` · دیتابیس/WAL/SHM با `UMask=0077` → `600`
  - بکاپ‌ها `600` · `/etc/nimkat/backup.key` → `640 root:nimkat`
- [ ] unitها: `NoNewPrivileges=true` · `PrivateTmp=true` · `UMask=0077` · `Restart=always`
- [ ] به‌روزرسانی امنیتی OS در پنجرهٔ نگهداری: `apt update && apt upgrade`
- [ ] بدون پورت اضافه؛ خروجی فایروال فقط نیاز Kavenegar/Zarinpal/DNS

**رفتارهای امنیتی آزموده‌شده روی همین بسته (سندباکس):** نبود دسترسی وب به `.env`/DB (404) · بدون هدر CORS (طراحی same-origin) · گارد Origin خصمانه (403) · خطاهای ساخت‌یافته بدون stack trace · سقف نرخ OTP (429) · امتناع `COOKIE_SECURE=false` در production · ردّ نوشتن source توسط `nimkat` · خواندن‌نشدن `backend/.env` توسط `nimkat`.

---

## ۱۱. گیت‌های پس از نصب (Health / Readiness / fail-closed) ✅ (همه در دریل محلی همین بسته سبز)

```bash
# 1) سلامت
curl -s http://127.0.0.1:8000/api/health
# {"ok":true,"service":"nimkat-api","version":"1.0.0"}
curl -s -o /dev/null -w "%{http_code}\n" https://mynimkat.com/            # 200
curl -s -o /dev/null -w "%{http_code}\n" https://mynimkat.com/rss.xml     # 200 (SITE_URL=https)
curl -s -o /dev/null -w "%{http_code}\n" https://mynimkat.com/blog        # 200

# 2) Readiness (با نشست admin)
GET /api/admin/readiness   # شامل productionReady و چک‌های https/storage/provider-tests — صادقانه

# 3) رفتارهای fail-closed (بدون نیاز به کلید واقعی)
curl -s -X POST https://mynimkat.com/api/auth/otp/request \
  -H "Content-Type: application/json" -d '{"mobile":"09120000000"}'
# بدون Kavenegar: {"code":"SMS_UNAVAILABLE"} HTTP 503   ← ورودِ بدون SMS هرگز جعلی نمی‌شود
# 6 درخواست هم‌شماره در پنجرهٔ ۱۵دقیقه: HTTP 429 RATE_LIMITED
# Origin خصمانه روی POST: HTTP 403 ORIGIN_REJECTED

# 4) هدرهای امنیتی (از بیرون)
curl -sI https://mynimkat.com/ | grep -iE "content-security-policy|x-content-type|strict-transport"
# CSP (بدون unsafe-eval در production) + nosniff + HSTS

# 5) دسترسی فایل
curl -s --path-as-is -o /dev/null -w "%{http_code}\n" https://mynimkat.com/.env      # 404
curl -s --path-as-is -o /dev/null -w "%{http_code}\n" https://mynimkat.com/data/nimkat.db  # 404
```

**گیت‌های بسته (روی همین ZIP، در سندباکس):** `tsc --noEmit` = 0 خطا · `vitest` = **127/127** · `backend npm test` = **173/173** (شامل۶ تست Bootstrap) · بیلد و استارت فرانت + صفحات 200 · دریل Bootstrap سرتاسری (بخش ۷.۲).

**پس از GO-LIVE:** `GET /api/admin/readiness` را با نشست admin اجرا و قبل از اعلام عمومی، همهٔ آیتم‌هایش را برطرف کنید؛ پاسخ 500 هرگز stack trace ندارد.

---

## ۱۲. سرویس‌های خارجی (وضعیت + تنظیم)

> وضعیت‌ها بر پایهٔ کد و رفتار واقعی در این نسخه (بدون هیچ کلید جعلی):

| سرویس | وضعیت | شواهد fail-closed | اقدام مالک |
|---|---|---|---|
| **Kavenegar (پیامک OTP)** | **CONFIGURATION REQUIRED** | سیم‌کشی کامل: `server.js:47 → providers.js:74 → api.kavenegar.com/verify/lookup`؛ بدون تنظیم: production → **503 `SMS_UNAVAILABLE`** (آزموده) | **اول Bootstrap (بخش ۷.۲)** → پنل → Integrations → پیامک (`enabled=true` + کلید + الگو) → تست ارسال واقعی → سپس تغییر شمارهٔ admin |
| **Zarinpal (درگاه)** | **CONFIGURATION REQUIRED** | گیت `providers.js:31`: در production بدون `merchantId`/فعال → **503 «درگاه پرداخت فعال نیست»**؛ production با sandbox/بدون HTTPS هم 503 | مرچنت واقعی → Integrations → درگاه: `enabled=true`، `sandbox=false` → تست پرداخت کوچک + refund |
| **ClamAV (اسکن آپلود)** | **OPTIONAL** | پیش‌فرض `enabled:false`؛ بدون آن **آپلود/انتشار جزوه 503** (fail-closed) | آدرس `clamd` و فعال‌سازی، **یا** پذیرش عدم آپلود جزوه در عرضهٔ اولیه |
| **Skyroom (کلاس آنلاین)** | **OPTIONAL** | پیش‌فرض `enabled:false`؛ اتصال کلاس آنلاین بدون آن **503 صریح**؛ هستهٔ سایت مستقل است | کلید API + domain، یا تصمیم به عدم استفاده |
| **Ollama (دستیار)** | **OPTIONAL** | موتور پیش‌فرض `engine=knowledge` مستقل کار می‌کند؛ خطای Ollama → پاسخ صریح بدون هالویون | نصب Ollama محلی + `engine=ollama` فقط اگر بخواهید |

پس از هر فعال‌سازی: `GET /api/admin/integrations` → `enabled:true` + `credentialsConfigured:true`. جزئیات: `EXTERNAL-SERVICES-SETUP.md` و `docs/release/EXTERNAL-SERVICES-READINESS.md`.

---

## ۱۳. Backup / Restore / Rollback

### بکاپ روزانه (cron) ⏳ (الگوی M39 بازبینی‌شده — فرمان‌ها در سندباکس آزموده)

```cron
# /etc/cron.d/nimkat-backup   (chmod 644 + newline پایانی + فرار %)
30 3 * * * nimkat NIMKAT_BACKUP_KEY=$(cat /etc/nimkat/backup.key) /usr/bin/node /opt/nimkat/nimkat-release-145a3cc/backend/scripts/backup.js backup /var/lib/nimkat/data /var/backups/nimkat/nimkat-$(date +\%F).enc >> /var/log/nimkat-backup.log 2>&1 || echo "$(date -Is) BACKUP-FAILED rc=$?" >> /var/log/nimkat-backup.log
53 3 * * * root f=/var/backups/nimkat/nimkat-$(date +\%F).enc; if [ -s "$f" ] && [ "$(wc -c < "$f")" -gt 100000 ] && head -c 14 "$f" | grep -q NIMKAT-BACKUP-1; then echo "$(date -Is) BACKUP-HEALTH-OK" >> /var/log/nimkat-backup.log; else echo "$(date -Is) BACKUP-HEALTH-FAILED" >> /var/log/nimkat-backup.log; fi
15 4 * * * root f=/var/backups/nimkat/nimkat-$(date +\%F).enc; if [ -s "$f" ] && head -c 14 "$f" | grep -q NIMKAT-BACKUP-1; then find /var/backups/nimkat -name 'nimkat-*.enc' -mtime +30 -delete; echo "$(date -Is) RETENTION-OK" >> /var/log/nimkat-backup.log; else echo "$(date -Is) RETENTION-SKIPPED-no-valid-todays-backup" >> /var/log/nimkat-backup.log; fi
```

**دسترسی‌های cron (چک مالکیت):** کاربر `nimkat` است → `/etc/nimkat/backup.key` با `640 root:nimkat` خواندنی است ✓ · لاگ‌فایل از قبل با مالک `nimkat` ساخته شده (بخش ۱) ✓ · مسیر backup.js با نام بستهٔ جدید ✓ · ابزار کلید برابر با `NIMKAT_SETTINGS_KEY` را رد می‌کند (کلید بکاپ جدا — بخش ۱) ✓.
پس از نوشتن: `chmod 644` + اعتبارسنجی ساختار فیلدها/`newline`/فرار `%` (دستورهای `awk` در `UBUNTU-22.04-DEPLOYMENT-PLAN.md` §۷). اعلان شکست فقط لاگ است — روش اطلاع‌رسانی تصمیم مالک.

### دریل دستی بکاپ/بازیابی ✅ (در سندباکس روی DB تازهٔ همین بسته اجرا شده)

```bash
# بکاپ (از DB زنده/بوت‌شده — نه seed خام)
NIMKAT_BACKUP_KEY=$(cat /etc/nimkat/backup.key) node \
  /opt/nimkat/nimkat-release-145a3cc/backend/scripts/backup.js \
  backup /var/lib/nimkat/data /var/backups/nimkat/manual-$(date +%F).enc
# خروجی آزموده: {"bytes":1081344,"created":true} · فایل mode 600 · هدر NIMKAT-BACKUP-1

# بازیابی به مسیر «ناموجود» (هرگز overwrite نمی‌کند)
NIMKAT_BACKUP_KEY=<همان کلید> node .../backup.js restore /var/backups/nimkat/manual-YYYY-MM-DD.enc /var/lib/nimkat/data-restored
# خروجی آزموده: {"restored":true,"integrity":"ok"} · برابری 114 جدول/10 کاربر ✓
# کلید غلط: «Unsupported state or unable to authenticate data» + بدون ساخت مسیر نیمه‌بازیابی ✓
```

- سقف ابزار: DB تا **128MB**؛ بالاتر خطای صریح.
- **دریل ماهانهٔ بازیابی الزامی:** هر ماه یک restore آزمایشی به مسیر موقت + `integrity:"ok"` + مقایسهٔ شمار ردیف‌ها.

### ارتقا (N → N+1) و Rollback ⏳ (الگوی `UPGRADE-ROLLBACK.md`)

```bash
#0) بکاپ پیش از ارتقا — الزامی (همان دستور بالا با نام pre-upgrade)
#1) استخراج نسخهٔ جدید «کنار» نسخهٔ فعلی (هرگز in-place پاک نکنید)
#2) کپی backend/.env و frontend/.env از نسخهٔ قبلی (خارج از ZIP هستند؛ مجوزها حفظ شود)
#3) npm ci + بیلد فرانت + چرخش مالکیت .next (بخش‌های ۵ و ۶)
#4) به‌روزرسانی WorkingDirectory/ExecStart در دو unit + daemon-reload + restart
#5) تأیید health/صفحات + status بخش ۷ (اگر bootstrap مصرف نشده، فایل وضعیت دست‌نخورده می‌ماند)
```

- Migration در بوت، idempotent و **فقط رو به جلو**؛ پرش چندنسخه‌ای از مسیر بکاپ می‌گذرد.
- **هرگز `NIMKAT_SETTINGS_KEY` را در ارتقا عوض نکنید** (عوض‌کردن = بازتنظیم Integrations و غیرقابل‌بازشدن شدن secrets).
- **Rollback:** stop سرویس‌ها → نگه‌داشتن دیتای فعلی با نام تاریخی → در صورت تغییر اسکیما، restore آخرین `.enc` سالم → بازگردانی unitها به نسخهٔ قبلی → start → health. نسخهٔ قبلی همیشه در `/opt/nimkat/` می‌ماند (بازگشت کد = فقط عوض‌کردن `ExecStart`).

---

## پیوست — تطبیق با مستندات موجود

| سند موجود | این راهنما چه چیزی را به‌روز/اصلاح کرد |
|---|---|
| `INSTALLATION-GUIDE.md` | مراحل استخراج/env/npm/بیلد/health با بستهٔ `145a3cc`؛ **تولید Secret از الگوی sed (که می‌توانست هر دو کلید را یکسان کند) به الگوی سه‌تولیدی + placeholder متفاوت + اعتبارسنجی اجباری اصلاح شد** (بخش ۴)؛ افزودهٔ Bootstrap (بخش ۷.۲). |
| `UBUNTU-22.04-DEPLOYMENT-PLAN.md` | پایهٔ systemd/nginx دوفاز/cron/مجوزها حفظ؛ **مالکیت `.next` برای `nimkat` و `UMask=0077` و `frontend/.env=640` افزوده شد (اصلاح مانع بخش‌های ۶ و ۸)**؛ دامنه `nimkat.ir` → `mynimkat.com`؛ مسیرها → `nimkat-release-145a3cc`. |
| ماتریس وضعیت سرویس‌ها | Kavenegar: از «سیم‌کشی‌نشده» (م۳۴) به **سیم‌کشی‌کامل + CONFIGURATION REQUIRED + پیش‌نیاز Bootstrap** اصلاح شد. |
| `PRODUCTION-ENVIRONMENT.md` | مقادیر env با میزبان `mynimkat.com`؛ `COOKIE_*` برای دامنهٔ تکی (`true/lax/false`)؛ `TRUST_PROXY=1`. |
| `BACKUP-RESTORE.md` / `UPGRADE-ROLLBACK.md` | بدون تغییر رفتار؛ ارجاع مسیر به بستهٔ جدید (بخش ۱۳). |
| `GO-LIVE-CHECKLIST.md` | گیت‌های بخش ۱۱ همان چک‌لیست‌اند؛ وضعیت سرویس‌ها در بخش ۱۲. |

**شفافیت تست‌ها:**

| دسته | موارد |
|---|---|
| ✅ **اجرا شده (سندباکس — نه سرور واقعی)** | سلامت بسته: `unzip -t` · هش · manifest ۱۰۲۲تایی · comm با git (فقط releases+لاگ غایب، ۰ اضافه) · `npm ci` ×۲ · `tsc=0` · `vitest 127/127` · `backend 173/173` · بوت production · دستورهای بخش ۴ (مثبت: SECRETS-OK · منفی: رد مقادیر برابر) · مالکیت با کاربر واقعی `nimkat` (شکست/رفع image-cache · ردّ نوشتن source · خواندن‌نشدن `.env`) · دریل Bootstrap سرتاسری · رفتارهای fail-closed (503/429/403/401/404) · بکاپ/بازیابی/کلیدغلط · پایداری ری‌استارت · امتناع `COOKIE_SECURE=false` |
| ⏳ **فقط بازبینی** | systemd units · `nginx -t` و certbot و ufw · cron واقعی · ترتیب DNS→HTTPS · SSH hardening · به‌روزرسانی OS |
| 🔒 **نیازمند دسترسی/کلید مالک** | اجرای واقعی روی Ubuntu سرور · DNS/SSL `mynimkat.com` · کلید Kavenegar/الگو · مرچنت Zarinpal · تغییر شمارهٔ admin · ClamAV/Skyroom/Ollama (اختیاری) |
