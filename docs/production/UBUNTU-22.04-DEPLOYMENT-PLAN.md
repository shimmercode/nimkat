# UBUNTU-22.04-DEPLOYMENT-PLAN — برنامهٔ اجرایی نصب Nimkat روی سرور کارفرما (Ubuntu 22.04 LTS)

> تاریخ: ۲۰۲۶-۱۲-۰۶ · نسخهٔ هدف: Branch `arena/a0252607-nimkat` · Commit **`3fb4fe5`** · Release **`dist/nimkat-release-3fb4fe5.zip`** (SHA-256 `7c0f8229ce424c5ae8a39250b03d1e0d5699899fcf12801dc6a4ef106e525409`، ۱۰۰۶ فایل، بدون تغییر)
> مشخصات مقصد: Ubuntu 22.04 LTS 64-bit · پورت 1Gbps · ترافیک ماهانه 300GB
> **محدودیت‌ها رعایت شده:** هیچ اقدامی روی سرور واقعی انجام نشد (دسترسی وجود ندارد) · هیچ هزینه/سرویس جدیدی ایجاد نشد · در تست‌ها فقط دادهٔ آزمایشی · Release بدون تغییر · هیچ توسعهٔ قابلیت جدیدی نشد.

---

## ۰. پاسخ نهایی: آیا بستهٔ فعلی بدون تغییر کد روی Ubuntu 22.04 قابل نصب است؟

### ✅ بله — بدون هیچ تغییر کد/فایل سورس، مشروط به رعایت مراحل همین سند.

**شواهد اجرایی (امروز، تست کامل نصب از صفر روی همین بسته):**

| مرحلهٔ نصب | نتیجهٔ اجرا | شاهد |
|---|---|---|
| استخراج ZIP (`unzip`) | ✅ ۱۰۰۶ فایل، `unzip -t` → No errors | `dist/nimkat-release-3fb4fe5.zip` |
| `backend && npm ci` | ✅ ۷۸ پکیج — `better-sqlite313.0.3` بارگذاری شد | خروجی اجرا |
| `frontend && npm ci` | ✅ ۱۲۵ پکیج | خروجی اجرا |
| بوت بک‌اند با `NODE_ENV=production` | ✅ `/api/health` → `{"ok":true}` زیر ۲ ثانیه · `promotions` 200 · ساخت خودکار `data/` (DB + WAL + `editor-media/`) | خروجی اجرا |
| `npx next build` (با env و API بالا) | ✅ **۱۴٫۵ ثانیه** — همهٔ مسیرها Static/Dynamic ساخته شد | خروجی اجرا |
| `npx next start --port3000` | ✅ `Ready in157ms` | خروجی اجرا |
| صفحات و API از طریق فرانت | ✅ خانه 200 (94,376B در31ms) · `rss.xml`200 · `blog`200 · `promotions` از proxy200 · `health`200 | خروجی اجرا |
| نشانگر نسخهٔ m35 | ✅ کاورهای بلاگ `images/blog/*.webp` | خروجی اجرا |
| Backup → Restore روی همین نصب | ✅ `{"restored":true,"integrity":"ok"}` و برابری104 جدول/10 کاربر | بخش۶ |

**صادقانه دربارهٔ پوشش تست‌ها:**
- محیط اجرا: **Debian12 (bookworm)** با Node **v22.22.3/npm10.9.8** — نه خودِ Ubuntu 22.04. تحلیل سازگاری: glibc سرور مقصد (2.35) بالاتر از حداقل مورد نیاز Node22 (≥2.28) است؛ باینری SQLite از `prebuilds/` داخل خودِ تاریخچهٔ npm بارگذاری می‌شود (چند-سکویی، بدون کامپایل در زمان اجرا)؛ هیچ artifact مخصوص دیسترو در بسته نیست (۰ symlink،۰ مسیر مطلق،۰ نام با `..`).
- **سیستم‌عامل/`systemd`/`nginx`/`certbot`/`ufw` روی سرور واقعی اجرا نشده‌اند** (در سندباکس systemd و nginx موجود نیستند) — فایل‌های پیکربندی این سند بازبینی و با نمونهٔ معتبرِ مخزن (`nginx.conf`، الگوی GO-LIVE) تطبیق داده شده‌اند؛ اولین اجرای واقعی با چک‌لیست بخش۹ تأیید می‌شود.
- `npm ci` در سندباکس به‌خاطر مسدودی شبکه به `nodejs.org` به `npm_config_nodedir=/usr/local` نیاز داشت؛ **روی سرور واقعی دسترسی عادی اینترنت وجود دارد** و همان دستور سادهٔ بخش۲ کافی است (به‌علاوهٔ `build-essential` به‌عنوان کلاه‌ایمنی).

---

## ۱. سازگاری کامل ZIP با Ubuntu 22.04 (بند۱)

| بررسی | نتیجه |
|---|---|
| سلامت آرشیو | ✅ `unzip -t` → «No errors detected» |
| symlink خراب (`120000`) | ✅ صفر مورد در git و ZIP |
| مسیر مطلق / Path Traversal در نام فایل‌ها | ✅ صفر مورد (همه زیر پیشوند `nimkat-release-3fb4fe5/`) |
| `package-lock.json` | ✅ هر دو موجود با `lockfileVersion:3` (با npm همراه Node22 = npm10 سازگار) |
| فیلد `engines` مسدودکننده | ✅ ندارد (npm engine-strict خطا نمی‌دهد) |
| `.env` واقعی / DB / secret در ZIP | ✅ صفر (فقط `.env.example`) |
| وابستگی native | ✅ `better-sqlite3@13.0.3` با `prebuilds/linux-x64.node` داخل تاریخچه — بارگذاری موفق بدون کامپایل |
| Node مورد نیاز | Node **22.x** (تست‌شده 22.22.x) — پیش‌فرض Ubuntu 22.04 (v12) **کافی نیست** → نصب طبق بخش۲ الزامی |
| nginx پیش‌فرض Ubuntu 22.04 | **1.18** — همهٔ دستورهای بخش۴ سازگارند؛ اما دستور جدید `http2 on;` (nginx≥1.25) را **نباید** استفاده کرد → از سینتکس قدیمی `listen443 ssl http2;` استفاده شده ✓ |
| تست اجرایی امروز | ✅ کل زنجیرهٔ نصب→بیلد→اجرا→سلامت (جدول صدر سند) |

---

## ۲. پیش‌نیازها: Node.js 22 و وابستگی‌های Native (بند۲)

```bash
# --- بسته‌های سیستمی (Ubuntu22.04) ---
sudo apt-get update
sudo apt-get install -y unzip curl ca-certificates build-essential python3 \
  nginx certbot python3-certbot-nginx ufw

# --- Node.js 22 از مخزن رسمی NodeSource (پیش‌فرض apt = v12 → قدیمی) ---
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node --version   # انتظار: v22.x
npm --version    # انتظار: 10.x

# --- کاربر سرویس (بدون login) ---
sudo useradd --system --create-home --home-dir /var/lib/nimkat \
  --shell /usr/sbin/nologin nimkat
sudo mkdir -p /var/lib/nimkat/data /var/backups/nimkat /etc/nimkat
sudo chown -R nimkat:nimkat /var/lib/nimkat /var/backups/nimkat
sudo chmod750 /var/lib/nimkat/data
```

**نکات Native:**
- `build-essential` + `python3` = کلاه‌ایمنی برای `node-gyp` (در صورت نیاز به کامپایل `better-sqlite3`، headerها از `nodejs.org` دانلود می‌شوند — در سرور واقعی در دسترس).
- مسیر عادی اجرا: باینری از `prebuilds/` داخل تاریخچهٔ npm بارگذاری می‌شود؛ **کامپایل در زمان اجرا هرگز لازم نیست** (آزموده‌شده در تست امروز).
- اثبات بارگذاری: `node -e "require('better-sqlite3')"` → نسخه `13.0.3` ✓

---

## ۳. نصب گام‌به‌گام: از صفر تا انتها (systemd + Nginx) (بند۳)

> وضعیت اعتبارسنجی: مراحل۳.۱–۳.۴ و۳.۷ (استخراج، env، npm، بیلد، اجرا، health) **امروز اجرا شد**؛ مراحل systemd/nginx/certbot/ufw (**۳.۵–۳.۶،۳.۸**) فقط بازبینی‌شده‌اند و اجرای واقعی با چک‌لیست بخش۹ روی سرور مالک است.

### ۳.۱ استخراج بسته
```bash
sudo mkdir -p /opt/nimkat && cd /opt/nimkat
sudo unzip /path/to/nimkat-release-3fb4fe5.zip
cd /opt/nimkat/nimkat-release-3fb4fe5
# بررسی: backend/src/server.js و frontend/package.json وجود دارند
```

### ۳.۲ فایل‌های Environment (مقادیر را روی سرور تولید کنید؛ هرگز در چت/ticket)
```bash
# backend/.env  — پرکردن از روی backend/.env.example با مقادیر زیر:
sudo tee backend/.env >/dev/null <<EOF
NODE_ENV=production
PORT=8000
BIND_HOST=127.0.0.1
NIMKAT_DATA_DIR=/var/lib/nimkat/data
NIMKAT_SECRET=$(openssl rand -hex 32)
NIMKAT_SETTINGS_KEY=$(openssl rand -hex 32)
PUBLIC_SITE_URL=https://nimkat.ir
SITE_URL=https://nimkat.ir
APP_ORIGINS=https://nimkat.ir
COOKIE_SECURE=true
COOKIE_SAME_SITE=lax
COOKIE_PARTITIONED=false
TRUST_PROXY=1
EOF
sudo chmod600 backend/.env

# frontend/.env
sudo tee frontend/.env >/dev/null <<EOF
API_INTERNAL_URL=http://127.0.0.1:8000
BACKEND_INTERNAL_PORT=8000
NEXT_TELEMETRY_DISABLED=1
SITE_URL=https://nimkat.ir
EOF
sudo chmod600 frontend/.env
```
**هشدارهای الزامی (از INSTALLATION-GUIDE آزموده‌شده):**
- متغیرهای کامنت‌شدهٔ `.env.example` باید **uncomment و مقداردار** شوند (مثل `NIMKAT_DATA_DIR`) وگرنه اعمال نمی‌شوند.
- `SITE_URL` باید **https** باشد وگرنه `/rss.xml` با 503 رد می‌کند (fail-closed).
- `COOKIE_*` برای دامنهٔ تکی (پشت یک nginx): `true/lax/false` طبق بالا؛ فقط اگر API روی دامنهٔ جدای دیگری باشد `COOKIE_SAME_SITE=none`.
- `NIMKAT_AUTO_LISTEN` در production **ست نشود**.
- کوکی‌های http فقط با `COOKIE_SECURE=false` کار می‌کنند (تست محلی http) — در سرور واقعی با HTTPS همین مقادیر بالا درست‌اند.

### ۳.۳ نصب وابستگی‌ها و بیلد
```bash
cd /opt/nimkat/nimkat-release-3fb4fe5/backend  && sudo -u nimkat npm ci --no-audit --no-fund
cd ../frontend                                 && sudo -u nimkat npm ci --no-audit --no-fund

# نکتهٔ مجوزها: نصب/بیلد با root انجام می‌شود (خروجی root-owned و فقط‌خواندنی است)؛
# سرویس‌ها با کاربر nimkat فقط می‌خوانند و فقط در NIMKAT_DATA_DIR می‌نویسند.

# ابتدا بک‌اند را موقتاً بالا بیاورید (بیلد به API زنده نیاز دارد تا صفحات SSR با دادهٔ CMS پر شوند):
cd backend && set -a && . ./.env && set +a && node src/server.js > /tmp/nimkat-build-api.log 2>&1 &
sleep3; curl -s http://127.0.0.1:8000/api/health     # انتظار: {"ok":true,...}

# سپس بیلد فرانت (حتماً با env):
cd ../frontend && set -a && . ./.env && set +a && npx next build
# انتظار: ✓ Compiled Successfully + Generating static pages

# توقف پروسهٔ موقت مرحلهٔ بیلد (فقط همین):
pkill -f "node src/server.js"
```

### ۳.۴ سرویس‌های systemd
```ini
# /etc/systemd/system/nimkat-api.service
[Unit]
Description=Nimkat API
After=network.target

[Service]
Type=simple
User=nimkat
Group=nimkat
WorkingDirectory=/opt/nimkat/nimkat-release-3fb4fe5/backend
EnvironmentFile=/opt/nimkat/nimkat-release-3fb4fe5/backend/.env
ExecStart=/usr/bin/node src/server.js
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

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
WorkingDirectory=/opt/nimkat/nimkat-release-3fb4fe5/frontend
EnvironmentFile=/opt/nimkat/nimkat-release-3fb4fe5/frontend/.env
ExecStart=/usr/bin/npx next start --hostname 127.0.0.1 --port 3000
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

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
- چرخش/حجم لاگ: `journald` با `SystemMaxUse=200M` در `/etc/systemd/journald.conf` (الگوی GO-LIVE §۲) — لاگ‌رایتر خارجی لازم نیست.
- پورت‌های 8000/3000 روی `127.0.0.1` bind شده‌اند (دفاع در عمق — پشت nginx).

### ۳.۵ پیکربندی Nginx و HTTPS
فایل کامل در **بخش۴**. خلاصهٔ اجرا:
```bash
# فایل کامل را از بخش۴ بردارید و ذخیره کنید:
sudo nano /etc/nginx/sites-available/nimkat     # ← متن کامل سند در بخش۴
sudo ln -s /etc/nginx/sites-available/nimkat /etc/nginx/sites-enabled/nimkat
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# گواهی SSL (پس از اتصال DNS دامنه به IP سرور):
sudo certbot --nginx -d nimkat.ir -d www.nimkat.ir --redirect --hsts
sudo systemctl status certbot.timer     # تمدید خودکار (پیش‌فرض فعال)
```

### ۳.۶ فایروال
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow80/tcp
sudo ufw allow443/tcp
sudo ufw enable && sudo ufw status verbose
# پورت8000/3000 هرگز allow نمی‌شوند (فقط localhost)
```

### ۳.۷ تأیید نهایی نصب
```bash
curl -s http://127.0.0.1:8000/api/health                      # {"ok":true,...}
curl -s -o /dev/null -w "%{http_code}\n" https://nimkat.ir/    # 200
curl -s -o /dev/null -w "%{http_code}\n" https://nimkat.ir/rss.xml   # 200
curl -s -o /dev/null -w "%{http_code}\n" https://nimkat.ir/blog      # 200
sudo systemctl is-enabled nimkat-api nimkat-web               # enabled enabled
```

### ۳.۸ Cron بکاپ — به بخش۷ منتقل شد.

---

## ۴. پیکربندی Nginx: HTTPS · Reverse Proxy · SSE · WebSocket (بند۴)

```nginx
# /etc/nginx/sites-available/nimkat
# الگوی مخزن: nginx.conf (نسخهٔ docker) — این نسخه برای سرور واقعی با127.0.0.1 بازنویسی شده.

map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

# --- HTTP: ACME + ریدایرکت به HTTPS ---
server {
    listen80;
    listen [::]:80;
    server_name nimkat.ir www.nimkat.ir;
    server_tokens off;

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
    location / {
        return301 https://$host$request_uri;
    }
}

# --- HTTPS ---
server {
    listen443 ssl http2;              # ← سینتکس سازگار با nginx1.18 (Ubuntu 22.04)
    listen [::]:443 ssl http2;
    server_name nimkat.ir www.nimkat.ir;
    server_tokens off;

    ssl_certificate     /etc/letsencrypt/live/nimkat.ir/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/nimkat.ir/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    client_max_body_size6m;           # بیشینهٔ واقعی: آپلود تصویر5MB (کد: JSON256KB)

    # --- SSE (realtime) : /api/events ---
    location /api/events {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version1.1;
        proxy_set_header Connection "";          # حذف hop-by-hop؛ keepalive برای SSE
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;                     # الزامی — استریم فوری
        proxy_cache off;
        proxy_read_timeout3600s;                 # اتصال بلندمدت SSE
    }

    # --- API ---
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout60s;                   # ≥60s (SSE داخلی30s + headroom)
    }

    # --- Next.js ---
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version1.1;
        proxy_set_header Upgrade $http_upgrade;   # WebSocket pass-through اختیاری (نکست در production نیاز ندارد)
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

**جدول بررسی (بند۴):**

| مورد | وضعیت | توضیح |
|---|---|---|
| HTTPS + ریدایرکت + HSTS | ✅ بازبینی‌شده | certbot `--nginx --hsts`؛ کوکی `Secure=true` فقط با HTTPS کار می‌کند |
| `X-Forwarded-For/Proto` صریح + `TRUST_PROXY=1` | ✅ | جعل XFF با تست `zz-proxy-security` پوشش دارد |
| SSE (`/api/events`) | ✅ معماری تأییدشده | realtime این پروژه **SSE است نه WebSocket**؛ `proxy_buffering off` + `Connection ""` + timeout3600s (هماهنگ با `nginx.conf` مخزن) |
| WebSocket | ✅ N/A | نیازی نیست (SERVER-COMPATIBILITY)؛ pass-through اختیاری گذاشته شد |
| `client_max_body_size` | ✅ | 6m ≥ بیشینهٔ واقعی آپلود5MB |
| Double-gzip | ✅ | Next خودش gzip می‌دهد؛ nginx gzip را فعال **نکنید** |
| `http2` | ✅ | با سینتکس `listen…ssl http2` (nginx1.18) |
| اعتبارسنجی `nginx -t` | ⏳ سرور واقعی | در سندباکس nginx نصب نیست — دستور `nginx -t` در۳.۵ الزامی است |

---

## ۵. مسیر دائمی SQLite و فایل‌های کاربران (بند۵)

| چیز | مسیر نهایی | مالک/مجوز |
|---|---|---|
| ریشهٔ داده | `/var/lib/nimkat/data` (از `NIMKAT_DATA_DIR`) | `nimkat:nimkat` · `750` |
| دیتابیس | `/var/lib/nimkat/data/nimkat.db` (+ `nimkat.db-wal`/`-shm` هنگام کار) | `600` |
| فایل‌های کاربر (رسانهٔ editor و …) | `/var/lib/nimkat/data/editor-media/` | `nimkat` |
| کلید رمزنگاری dev-fallback | `settings.key` (فقط وقتی env نباشد؛ در production از `NIMKAT_SETTINGS_KEY` استفاده می‌شود) | `600` |
| بکاپ‌ها | `/var/backups/nimkat/nimkat-YYYY-MM-DD.enc` | `nimkat:nimkat` · `700`/فایل `600` |
| Secretهای سرویس (Kavenegar/Zarinpal/…) | داخل `service_settings` همان DB (رمزنگاری‌شده با `NIMKAT_SETTINGS_KEY`) | — |
| کلید بکاپ | `/etc/nimkat/backup.key` | `root:nimkat` · `640` |
| کد/نصب | `/opt/nimkat/nimkat-release-3fb4fe5/` | `root:root` (فقط‌خواندنی برای سرویس) |

**نکات حیاتی:**
- **هرگز `NIMKAT_SETTINGS_KEY` را عوض نکنید** — تغییر کلید = بازتنظیم Integrations ( secrets درگاه/پیامک غیرقابل بازشدن).
- انتقال خام فایل DB (rsync): یا سرویس stop باشد یا حتماً WAL/SHM همراه باشند — **روش رسمی: `backup.js`** (اسنپات با checkpoint WAL می‌گیرد).
- مهاجرت/seed در بوت، idempotent است (اجرای مجدد restart امن).

---

## ۶. تست Backup/Restore روی دیتابیس آزمایشی مستقل (بند۶)

**پروتکل اجرایی امروز (دادهٔ آزمایشی، بدون دادهٔ واقعی کاربر):**

1. ساخت DB آزمایشی مستقل: `NIMKAT_DATA_DIR=/tmp/m38-data` + seed اولیه + **یک‌بار بوت کامل سرور** (برای ساخت همهٔ جدول‌ها).
2. `backup.js backup` → فایل `.enc` · 3. `restore` به دایرکتوری جدید · 4. مقایسه · 5. کلید غلط · 6. اجرای فرمان cron.

**نتایج اندازه‌گیری‌شده:**

| تست | خروجی |
|---|---|
| بکاپ | `{"bytes":991232,"created":true}` → فایل `.enc` **1,321,877B** با مجوز **`-rw-------` (600)** و هدر `NIMKAT-BACKUP-1` |
| Restore | `{"restored":true,"integrity":"ok"}` |
| برابری منبع/بازیابی‌شده | `{"tables":104,"users":10,"ledger":0,"integrity":"ok"}` → **match:true** |
| رد با کلید غلط | ✅ رد شد: «Unsupported state or unable to authenticate data» (fail-closed، بدون نیمه‌بازیابی) |
| اجرای فرمان cron (شبیه‌سازی) | ✅ `/tmp/…/nimkat-2026-12-10.enc` ساخته شد (600) |
| تأخیر/حجم | زیر۱ ثانیه برای DB ~1MB؛ نسبت فشردگی `.enc` ≈۱٫۳× حجم DB |

**قوانین عملیاتی مهم (از رفتار واقعی ابزار):**
- **بکاپ باید از DB زنده/بوت‌شده گرفته شود** — روی seed خامِ بدون بوت، restore با «Required application tables missing» رد می‌شود (جدول‌هایی مثل `ledger_journals` در بوت ساخته می‌شوند). در production همیشه چنین است (سرویس بالاست).
- سقف ابزار: DB تا **128MB** (اکنون ~1MB؛ رشد ~۱۰۰۰× هم جا دارد)؛ بالاتر از آن پیام خطای صریح می‌دهد (backup جریانی = تصمیم آینده).
- کلید بکاپ باید **جدا** از `NIMKAT_SETTINGS_KEY` باشد (ابزار خودش رد می‌کند) و `settings.key`/کلید settings داخل خودِ فایل `.enc` embed می‌شود → بازیابی self-contained است.
- ابزار هرگز restore را overwrite نمی‌کند و مسیر هدف باید **ناموجود** باشد.

---

## ۷. Cron بکاپ روزانه و بررسی سلامت Backup (بند۷)

```cron
# /etc/cron.d/nimkat-backup   (روزانه03:30 — کاربر nimkat)
303 * * * nimkat NIMKAT_BACKUP_KEY=$(cat /etc/nimkat/backup.key) /usr/bin/node /opt/nimkat/nimkat-release-3fb4fe5/backend/scripts/backup.js backup /var/lib/nimkat/data /var/backups/nimkat/nimkat-$(date +\%F).enc >> /var/log/nimkat-backup.log2>&1

# بررسی سلامت نیم‌ساعت بعد (فایل امروز باید >100KB باشد؛ وگرنه در لاگ شکست ثبت می‌شود)
353 * * * root [ -s /var/backups/nimkat/nimkat-$(date +\%F).enc ] && [ $(stat -c%s /var/backups/nimkat/nimkat-$(date +\%F).enc) -gt100000 ] || echo "$(date -Is) BACKUP-HEALTH-FAILED" >> /var/log/nimkat-backup.log

# نگه‌داری۳۰ روز (قابل تنظیم مالک)
154 * * * root find /var/backups/nimkat -name 'nimkat-*.enc' -mtime +30 -delete
```
```bash
sudo chmod644 /etc/cron.d/nimkat-backup
# فرمان cron را یک‌بار دستی اجرا و نتیجه را ببینید (اجرای شبیه‌سازی‌شدهٔ امروز ✓ جدول بخش۶):
sudo -u nimkat NIMKAT_BACKUP_KEY=$(cat /etc/nimkat/backup.key) node \
  /opt/nimkat/nimkat-release-3fb4fe5/backend/scripts/backup.js \
  backup /var/lib/nimkat/data /var/backups/nimkat/nimkat-$(date +%F).enc
```
**دریل ماهانهٔ بازیابی (الزامی — GO-LIVE §۶):** هر ماه یک restore آزمایشی به مسیر موقت + `integrity:"ok"` + مقایسهٔ شمار ردیف‌ها (دستورها: بخش۶ یا `BACKUP-RESTORE.md §۳`).
**هشدار:** پشتهٔ SMTP ندارد → اعلانِ شکست بکاپ فقط لاگ است؛ روش اطلاع‌رسانی (لاگ‌خوانی دستی یا ابزار خارجی مالک) = تصمیم مالک.

---

## ۸. مصرف تقریبی RAM، Disk و ترافیک (بند۸)

### RAM (مقادیر اندازه‌گیری‌شده از load-test واقعی — SERVER-COMPATIBILITY)
| جزء | مقدار |
|---|---|
| بک‌اند (زیر فشار250VU) | ~137MB RSS |
| فرانت‌اند Next | ~197MB |
| nginx + systemd/journald + سیستم | ~200–400MB |
| **جمع کاری** | **~550–750MB** |
| پیشنهاد سرور | **2GB RAM + swap1GB** (حداقل قابل قبول:1.2GB) |

### Disk
| جزء | مقدار (اندازه‌گیری‌شده در نصب امروز) |
|---|---|
| `node_modules` بک‌اند | 78MB |
| `node_modules` فرانت | 628MB |
| `.next` (بیلد) | 305MB |
| **جمع کد/نصب** | **~1.0GB** |
| DB (104 جدول، seed) | ~1MB (WAL تا چندMB) |
| بکاپ روزانه | ~1.3MB/روز → ~40MB/ماه |
| رسانهٔ editor (بودجه) | ≤128MB |
| لاگ journald | ≤200MB |
| **جمع واقعی** | **~1.5–2GB** |
| حداقل/پیشنهاد | ≥3GB (مستندشده) / **20GB SSD** (رشد + بکاپ) |

### ترافیک (تخمین — با فرضِ صریح؛ عدد قطعی نیست)
| ورودی محاسبه | مقدار |
|---|---|
| صفحهٔ خانه سرد (اندازه‌گیری m35) | **748KB** (بدون فشردگی proxy)؛ سایر مسیرها422–624KB |
| دارایی‌های JS/CSS (چانک‌ها:256+240+216+200+136+132KB…) | در بازدیدهای بعدی از کش مرورگر (Next `immutable`) → صفر هزینه |
| فرض میانگین هر بازدید (ترکیب سرد/گرم) | ~450KB |
| **بودجه300GB/ماه** | ≈ **666هزار بازدید/ماه ≈22هزار بازدید/روز** (با فرض450KB)؛ با فرض سردِ خالص750KB ≈13هزار بازدید/روز |
| پورت1Gbps | N/A برای این اپ (صفحات زیر1MB؛ سقف کاری RPS اندازه‌گیری‌شده ~1920 روی2vCPU) |

⚠️ ترافیک عمدتاً **خروجی** است؛ تصاویر وبلاگ با m35 حدود **−92KB** برای خانه شدند (کاور ~45KB PNG → ~13.5KB WebP).

---

## ۹. چک‌لیست امنیت Ubuntu، Firewall، SSH، دسترسی فایل‌ها و کاربر محدود (بند۹)

- [ ] **کاربر سرویس:** `nimkat` با `shell=/usr/sbin/nologin` — اجرای سرویس‌ها با `User=nimkat` (بخش۲/۳.۴) ✓ الگو
- [ ] **فایروال:** ufw فقط OpenSSH/80/443؛ **8000/3000 هرگز باز نیستند** (هم bind محلی، هم ufw) — بخش۳.۶
- [ ] **SSH:** `PermitRootLogin no` · `PasswordAuthentication no` (کلید SSH) · پورت پیش‌فرض یا تغییر آن (تصمیم مالک) · `MaxAuthTries3`
- [ ] **fail2ban** (`sudo apt install fail2ban` + فعال‌سازی sshd) — توصیه‌شده، تصمیم مالک
- [ ] **مجوز فایل‌ها:** `.env` ها `600 root:root` · `/var/lib/nimkat/data` `750 nimkat:nimkat` · بکاپ‌ها `600` · `/etc/nimkat/backup.key` `640 root:nimkat` · کد `/opt/nimkat/...` `root:root` فقط‌خواندنی برای سرویس
- [ ] **Hardening سرویس:** `NoNewPrivileges=true` · `PrivateTmp=true` (در unitها) · `Restart=always`
- [ ] **HTTPS اجباری** + HSTS + هدرهای nosniff/frame-options/referrer (بخش۴)؛ CSP در لایهٔ proxy (GO-LIVE §۴)
- [ ] **لاگ:** journald `SystemMaxUse=200M` — بدون لاگ‌رایتر خارجی
- [ ] **بدون پورت اضافه:** بدون Redis/CDN/سرویس خارجی باز (فایروال خروجی فقط نیاز Kavenegar/Zarinpal/DNS)
- [ ] **پس از بوت اول:** تغییر شمارهٔ admin seed `09120000000` (GO-LIVE §۴) · `GET /api/admin/readiness` با نشست admin · پاسخ500 بدون stack trace
- [ ] **به‌روزرسانی امنیتی OS:** `apt update && apt upgrade` در پنجرهٔ نگهداری مالک (بسته‌های امنیتی Ubuntu)

---

## ۱۰. اتصال Kavenegar و Zarinpal در چک‌لیست Go-Live (بند۱۰)

**پیش‌نیاز:** `NODE_ENV=production` ✓ (بخش۳.۲) — بدون آن رفتار dev فعال می‌ماند.

### Kavenegar (الزامی برای ورود — بدون آن login با 503 fail-closed رد می‌شود)
1. [ ] **مالک:** حساب کاوه‌نگار + دریافت **API Key** + ثبت **الگوی OTP** تاییدشده.
2. [ ] ورود به پنل مدیریت → **Integrations → پیامک**: `enabled=true`، ثبت `apiKey` و `template` (Secret فقط داخل DB رمزنگاری‌شده؛ هرگز در env/لاگ).
3. [ ] **تست:** ارسال OTP به شمارهٔ واقعی → رسیدن پیامک → verify موفق → ست شدن کوکی نشست.
4. [ ] سقف‌ها:3 درخواست/۱۵دقیقه per-شماره،30 per-IP (پیش‌فرض env).

### Zarinpal (الزامی برای فروش واقعی)
1. [ ] **مالک:** مرچنت واقعی Zarinpal + `PUBLIC_SITE_URL=https://nimkat.ir` (callback باید از همان دامنهٔ رجیسترشده بیاید).
2. [ ] پنل → **Integrations → درگاه**: `enabled=true`، ثبت `merchantId`، **`sandbox=false`**.
3. [ ] **تست:** یک رزرو با مبلغ کم → هدایت به زرین‌پال → callback موفق → ردیف ledger → سپس **یک refund** و تأییدش.
4. [ ] عدم تطابق مبلغ/شناسه رد می‌شود؛ پرداخت ناموفق journal نمی‌سازد (رفتار تست‌شده).

### سایر (طبق GO-LIVE §۵)
5. [ ] ClamAV (برای آپلود جزوه؛ بدون آن آپلود 503) · Skyroom (کلاس آنلاین) · Ollama (دستیار) — اختیاری، تصمیم مالک.
6. [ ] `GET /api/admin/integrations` → هر سرویس فعال `enabled:true` + `credentialsConfigured:true`.

---

## ۱۱. مراحل نصب، به‌روزرسانی، Rollback و بازیابی اطلاعات (بند۱۱)

### نصب — همین سند (بخش۳) + `INSTALLATION-GUIDE.md` + `GO-LIVE-CHECKLIST.md`

### به‌روزرسانی (N → N+1) — اصلاح‌شده از `UPGRADE-ROLLBACK.md`
```bash
#0) بکاپ پیش از ارتقا — الزامی
NIMKAT_BACKUP_KEY=$(cat /etc/nimkat/backup.key) node \
  /opt/nimkat/nimkat-release-3fb4fe5/backend/scripts/backup.js \
  backup /var/lib/nimkat/data /var/backups/pre-upgrade-$(date +%F).enc

#1) نسخهٔ جدید را کنار نسخهٔ فعلی استخراج کنید (هرگز in-place پاک نکنید)
sudo unzip /path/to/nimkat-release-<NEW>.zip -d /opt/nimkat/
cd /opt/nimkat/nimkat-release-<NEW>

#2) envها را از نسخهٔ قبلی کپی کنید (خارج از ZIP هستند)
sudo cp /opt/nimkat/nimkat-release-3fb4fe5/backend/.env  backend/.env
sudo cp /opt/nimkat/nimkat-release-3fb4fe5/frontend/.env frontend/.env

#3) نصب و بیلد (فرانت با env و بک‌اندِ بالا — بخش۳.۳)
cd backend && sudo -u nimkat npm ci && cd ../frontend && sudo -u nimkat npm ci
# بک‌اند موقت بالا → npx next build → توقف

#4) مسیر ExecStart در دو unit systemd را به نسخهٔ جدید ببرید و restart
sudo systemctl daemon-reload && sudo systemctl restart nimkat-api nimkat-web

#5) تأیید سلامت (بخش۳.۷)
```
- Migrationها در بوت، idempotent و **فقط رو به جلو** هستند؛ پرش چندنسخه‌ای از مسیر بکاپ می‌گذرد نه از زنجیرهٔ migration.
- **هرگز `NIMKAT_SETTINGS_KEY` را در ارتقا عوض نکنید.**

### Rollback
```bash
sudo systemctl stop nimkat-api nimkat-web
# دیتای فعلی را نگه دارید (نام‌گذاری با تاریخ)
sudo mv /var/lib/nimkat/data /var/lib/nimkat/data.upgraded-$(date +%F)
# بازگردانی داده به نقطهٔ پیش از ارتقا (فقط اگر اسکیما تغییر کرده باشد)
NIMKAT_BACKUP_KEY=$(cat /etc/nimkat/backup.key) node \
  /opt/nimkat/nimkat-release-3fb4fe5/backend/scripts/backup.js \
  restore /var/backups/pre-upgrade-YYYY-MM-DD.enc /var/lib/nimkat/data
# unitها را به نسخهٔ قبلی برگردانید (ExecStart قبلی) و start کنید
sudo systemctl start nimkat-api nimkat-web
curl -s http://127.0.0.1:8000/api/health
```
- نسخهٔ قبلی همیشه در `/opt/nimkat/` باقی می‌ماند → بازگشت کد فقط با عوض‌کردن ExecStart.

### بازیابی اطلاعات (خرابی DB / از دست رفتن فایل)
1. سرویس را stop کنید.
2. `restore` آخرین `.enc` سالم به مسیر جدید (بخش۶) → `{"restored":true,"integrity":"ok"}`.
3. جایگزینی مسیر داده + start + health + برابری شمار ردیف‌ها/ledger + ورود مجدد.
- جزئیات کامل و رفتار خرابی: `BACKUP-RESTORE.md` · وضعیت‌های بازیابی: `UPGRADE-ROLLBACK.md`

---

## ۱۲. مواردی که به تصمیم مالک نیاز دارند

| # | تصمیم |
|---|---|
| 1 | **دسترسی سرور** (SSH/کلید) و زمان‌بندی پنجرهٔ نصب |
| 2 | **DNS دامنه** (nimkat.ir و زیردامنه‌ها → IP سرور) و زمان صدور TLS |
| 3 | **RPO/RTO رسمی** (پیشنهاد فنی: RPO=24h با cron روزانه، RTO<15min) + دورهٔ نگه‌داری بکاپ (پیشنهاد30روز) |
| 4 | **کلید بکاپ** (`/etc/nimkat/backup.key`) — تولید و نگهداری امن در سرور؛ هیچ‌جا در چت/ticket |
| 5 | حساب **Kavenegar** (API Key + الگو) و **Zarinpal** (merchantId) |
| 6 | فعال‌سازی اختیاری‌ها: **ClamAV** (آپلود جزوه)، **Skyroom** (کلاس آنلاین)، **Ollama** (دستیار) |
| 7 | تغییر **شماره admin** seed (`09120000000`) پس از اولین بوت |
| 8 | سیاست **SSH/فایروال** تکمیلی (fail2ban، پورت غیراستاندارد، محدودیت IP) |
| 9 | روش **اطلاع‌رسانی شکست بکاپ** (پشته SMTP ندارد — فقط لاگ) |
| 10 | **انتقال دادهٔ فعلی Render** یا شروع تمیز — مغایرت و گلوگاه در `RENDER-TO-SERVER-TRANSFER.md` §۳.۳ |
| 11 | **سیاست کوکی/iframe** (اگر سایت در iframe جاسازی شود → `COOKIE_SAME_SITE=none` + `COOKIE_PARTITIONED=true`) |
| 12 | **بودجهٔ رشد منابع** (افزایش RAM/Disk در صورت رشد بازدید از حدود بخش۸) |

---

## ۱۳. شفافیت: چه چیزی تست شد و چه چیزی نه

| مورد | وضعیت |
|---|---|
| کامل‌بودن ZIP، بدون symlink/مسیر مطلق، سلامت `unzip -t` | ✅ اجرا شد |
| `npm ci` هر دو بخش + بارگذاری `better-sqlite3` | ✅ اجرا شد (در سندباکس با `npm_config_nodedir=/usr/local`؛ سرور واقعی = دستور عادی بخش۲) |
| بوت production، بیلد، اجرا، health/صفحات/RSS/webp | ✅ اجرا شد (Debian12 + Node22.22.3) |
| Backup/Restore/کلیدغلط/اجرای cron | ✅ اجرا شد (DB آزمایشی مستقل /tmp) |
| تطابق با Ubuntu **22.04** (خودِ دیسترو) | ⏳ تحلیل‌شده (glibc/بدون artifact مخصوص/سینتکس nginx1.18) — **اجرا روی دیستروی واقعی: خیر** (دسترسی سرور نیست) |
| `systemd` unitهای واقعی، `nginx -t`، `certbot`، `ufw` | ⏳ فقط بازبینی — اجرا در اولین نصب مالک (بخش۳ و۹) |
| Kavenegar/Zarinpal واقعی | ⏳ نیازمند حساب مالک (بخش۱۰) |
| هزینه/سرویس جدید/تغییر Release/تغییر کد | ✅ صفر مورد |

**بستهٔ Release بدون هیچ تغییری باقی ماند:** `dist/nimkat-release-3fb4fe5.zip` · SHA-256 `7c0f8229…e525409` · commit `3fb4fe5`.
