# گزارش بازبینی و رفع موانع راهنمای نصب — Release `145a3cc`

> **تاریخ:** ۲۰۲۶-۱۲-۱۹ · **سندِ موضوع بازبینی:** `docs/production/INSTALL-UBUNTU-22.04-FINAL.md` (همان نام قبلی؛ نسخهٔ سند ۱.۱)
> **دامنه:** فقط رفع موانع اجرایی پیش از تحویل — بدون بازطراحی معماری، بدون قابلیت جدید، بدون دست‌زدن به Production/Render، بدون حذف/بازنشانی داده، بدون درخواست هیچ Secret از کاربر.
> **هشدار شفافیت:** هیچ‌یک از نتایج زیر «نصب موفق روی سرور واقعی» نیست؛ همه در سندباکس اجرا شده‌اند. سرور کارفرما بدون دسترسی SSH دست‌نخورده مانده است.

---

## ۱. موانع واقعی و اصلاحات انجام‌شده

### ۱.۰ گزارش تغییر سورس (پیش از هر اقدامی، طبق خواسته)

برای مانع Bootstrap (بند ۱.۲) تغییر سورس **ناگزیر** بود. دامنهٔ دقیق و اثر آن:

| فایل | نوع | تغییر |
|---|---|---|
| `backend/src/modules/auth/bootstrap.js` | **جدید** (۷۴ خط) | ماشین وضعیت `issued→consumed` در `NIMKAT_DATA_DIR/bootstrap.json` (mtime اتمیک، مجوز ۶۰۰). `issue()` = یک نشست admin با توکن‌های تصادفی ۳۲بایتی (دسترسی ۲۴ساعت)، باطل‌کردن نشست bootstrap قبلی، ردّ درخواست وقتی پیامک فعال است. `consumeIfNeeded()` = تطبیق با `sessionId` (پایدار در refresh rotation)، پاک‌کردن مقادیر کوکی از دیسک در نخستین استفادهٔ احرازشده، ثبت رویداد بدون secret. |
| `backend/src/modules/auth/index.js` | **ویرایش** (۷ خط net: +۶/−۱) | ۱ خط `require` + فراخوانی `consumeIfNeeded(session)` در `accessSession` **پس از** lookup موجود. |
| `backend/scripts/bootstrap-admin.js` | **جدید** (۴۵ خط) | CLI محلی `issue\|status`؛ JSON خالص در stdout، رویدادها در stderr؛ هیچ مقدار کوکی چاپ نمی‌شود. |
| `backend/tests/bootstrap-admin.test.js` | **جدید** (۱۶۶ خط) | ۶ تست: مصرف+پاک‌سازی+بدون‌secret‌درلاگ · ردّ وقتی SMS فعال · بازصدور/بازیابی با ابطال قبلی · نشست عادی مصرف نمی‌کند · ردّ بدون مدیر. |

**اثر:** `git diff --stat 2641ae2..145a3cc` = **۴ فایل، ۲۹۱+/۱−**. هیچ endpoint عمومی جدیدی اضافه نشد؛ جریان OTP عمومی، اعتبارسنجی نشست، CSRF و گارد Origin دست‌نخورده‌اند (تأیید با تست‌های موجود و دریل واقعی — بند ۲). Regression: **backend 173/173 · vitest 127/127 · tsc 0**.

### ۱.۱ مانع Secret Generation (راهنما)

- **مانع واقعی:** الگوی قبلی یک `sed` با **یک** بار ارزیابی `$(openssl rand -hex 32)` بود که هر دو خطِ دارای **placeholder یکسان** را با **یک مقدار واحد** پر می‌کرد — یک دستور واحد می‌توانست ناخواسته `NIMKAT_SECRET == NIMKAT_SETTINGS_KEY` بسازد؛ مقدار هم در argv فرمان می‌آمد.
- **اصلاح (بخش ۴ راهنما):** سه فرمان **جدا و مستقل** `openssl rand` (secret · settings · backup) → placeholderهای **متفاوت** `__NIMKAT_SECRET__` / `__NIMKAT_SETTINGS_KEY__` → مونتاژ با `python3` (مقادیر نه در argv نه در stdout) → **اعتبارسنجی اجباری**: غیرخالی · دقیقاً ۶۴هگز · **متفاوت** · کلید بکاپ نیز متفاوت؛ ناموفق = توقف (`SECRETS-INVALID`, exit 1) → shred فایل‌های میانی.
- **حفظ استقلال کلید بکاپ:** تولید در فرمان جدا (`/etc/nimkat/backup.key`) + همان اعتبارسنجی + خودِ ابزار `backup.js` برابری با `NIMKAT_SETTINGS_KEY` را رد می‌کند (رفتار موجود، بدون تغییر).
- **بدون افشای مقدار:** خروجی آزمون فقط `ENV-WRITTEN (values not shown)` و `SECRETS-OK` بود؛ جستجوی الگوی ۶۴هگز در خروجی = صفر. هیچ مقداری در Git/گزارش/مستندات نیست.

### ۱.۲ مانع Bootstrap مدیر اولیه (BLOCKER واقعی — اثبات‌شده از کد)

**گره:** دیتابیس خالی → seed مدیر `09120000000` (db.js:172) → ورود فقط با OTP → در production بدون Kavenegar: `providers.js sendOtp` پرتاب (`سرویس پیامک فعال نیست`) → `auth/index.js:66/74` → **503 `SMS_UNAVAILABLE`** (آزموده). تنظیم Kavenegar خودش از پنل مدیریت است = **پشت همان ورود**. هیچ مسیر امن دیگری برای ورود اولیه وجود نداشت → Deadlock = BLOCKER.

**راه‌حل پیاده‌شده (طراحی محدود/ایمن/یک‌بارمصرف):**

| شرط خواسته‌شده | تحقق |
|---|---|
| فقط روی سرور و از طریق دسترسی محلی | فقط CLI `scripts/bootstrap-admin.js` با env بارگذاری‌شدهٔ سرور؛ بدون shell سرور اجرا نمی‌شود. |
| بدون endpoint عمومی جدید | **صفر** route جدید در کد. |
| بدون رمز/توکن ثابت ازپیش‌تعیین‌شده | سه توکن تصادفی ۳۲بایتی در هر بار صدور (`crypto.randomBytes`). |
| غیرفعال‌شدن پس از موفقیت | نخستین استفادهٔ موفق → `consumed` (پاک‌سازی توکن‌ها + رویداد)؛ و **با `enabled=true` شدن پیامک، `issue` برای همیشه رد می‌شود** (`BOOTSTRAP_DISABLED`). |
| بدون OTP جعلی/دورزدن احراز عمومی | جریان OTP دست‌نخورده (آزموده: همچنان 503 در production). |
| ثبت رویداد بدون Secret | فقط `[auth] admin-bootstrap issued user=10` و `[auth] admin-bootstrap consumed` (آزموده در لاگ؛ بدون توکن/هش). |

**دریل سرتاسری اجراشده (production-mode، سندباکس):** `issue` → `GET /api/auth/me` با کوکی‌های فایل = **200 role=admin** → `status` = `consumed` + `hasPendingCookieValues:false` → توکن‌ها از دیسک حذف → OTP عمومی همچنان **503** → بازیابی قبل از فعال‌شدن پیامک با `issue` مجدد آزموده شد.

### ۱.۳ مانع مالکیت Runtime (بخش ۳)

با کاربر واقعی `nimkat` (ساخته‌شده در سندباکس) و درختِ `root:root` (شبیه نصب واقعی):

| آزمون | قبل از اصلاح | بعد از اصلاح |
|---|---|---|
| `next start` با `.next` ریشه‌محور | ❌ `EACCES mkdir .next/cache/images` + `Failed to write image to cache` + `unhandledRejection` (image-optimizer شکست) | ✅ `chown -R nimkat:nimkat frontend/.next` → صفر خطا، کش تصاویر توسط `nimkat` ساخته شد |
| خواندن `frontend/.env` توسط سرویس | ❌ `Failed to load env … EACCES` (هر بوت) | ✅ `640 root:nimkat` (فقط URL/پورت، بدون secret) → بدون خطا |
| نوشتن در سورس/`node_modules` توسط `nimkat` | — | ✅ `Permission denied` (درست — فقط‌خواندنی ماند) |
| نوشتن بک‌اند خارج از مسیر داده | — | ✅ صفر فایل جدید در درخت کد؛ فقط `NIMKAT_DATA_DIR` نوشتنی |
| `backend/.env` (secret) برای `nimkat` | — | ✅ `Permission denied` (۶۰۰ root:root؛ systemd به‌عنوان root تزریق می‌کند) |

**اصلاحات راهنما:** دستور الزامی `chown -R nimkat:nimkat frontend/.next` پس از هر build (بخش ۶) · جدول مالکیت پنجدسترسی (بخش ۶) · `UMask=0077` در هر دو unit (دیتابیس/WAL/SHM = 600) (بخش ۸) · `frontend/.env=640 root:nimkat` با دلیل (بخش ۴) · باز کردنِ نوشتنِ source/`.env`/محرمات هرگز.

### ۱.۴ سایر اصلاحات بازبینی راهنما (بند ۴)

- **ترتیب manifest:** `sha256sum -c` از بخش۲ (پیش از استخراج — بی‌معنا) به **بخش ۳ پس از استخراج** منتقل شد.
- **مسیرهای واقعی بسته:** هر ۲۴ ارجاع عملیاتی به `nimkat-release-145a3cc/` به‌روز شد (systemd WorkingDirectory/ExecStart، cron، build، backup، rollback).
- **systemd و مالکیت:** بند «مدل مجوزها» بازنویسی شد تا با `EnvironmentFile` (خوانده‌شده تا root قبل از User=)، `.next=nimkat` و `UMask=0077` هم‌خوان باشد.
- **cron و دسترسی Backup:** مسیر اسکریپت با نام بستهٔ جدید؛ چک شد که کاربر cron (=nimkat) کلید `640 root:nimkat` را می‌خواند و لاگ‌فایل از قبل مالک nimkat دارد.
- **ترکیب `$(…)` در sed حذف شد؛** `set -x` صریحاً ممنوع اعلام شد.
- **ترتیب DNS → فاز۱ → certbot → فاز۲** شفاف‌تر شد (certbot فقط پس از پاسخ DNS).
- **پیش‌نیاز Bootstrap** به ردیف Kavenegar در بخش ۱۲ افزوده شد.
- **quote/شل:** هر ۱۸ بلوک `bash` راهنما با `bash -n` → **صفر خطا**؛ بلوک‌های nginx لینت ساختاری (آکولاد/سمیکالون) شد.
- Health/Readiness، Originها/`APP_ORIGINS`، SSE (`Connection ""` + `proxy_buffering off`)، رفتارهای fail-closed سرویس‌های خارجی، Restore/Rollback: **بدون ایراد** یافت نشد (حفظ شدند).

---

## ۲. تست‌هایی که واقعاً اجرا شدند (سندباکس — نه سرور)

| دسته | نتیجه |
|---|---|
| یکپارچگی بسته | `unzip -t` ✓ · SHA-256 مطابق ✓ · manifest ۱۰۲۲فایل `sha256sum -c` همه OK ✓ · comm با `git ls-tree`: غایب = فقط `releases/`(۳۵۲، export-ignore) + ۱ لاگ · **اضافه = ۰** · بدون `.env`/DB/لاگ |
| گیت‌های کد | `backend npm test` **173/173** (۱۶۷ قبلی + ۶ bootstrap + …) · `vitest` **127/127** · `tsc --noEmit` **0** |
| دستورهای بخش ۴ (عیناً از راهنما) | مثبت: `ENV-WRITTEN` + `SECRETS-OK` + هر دو متفاوت/۶۴هگز + `.env=600 root:root` + **صفر مقدار در خروجی** · منفی: مقادیر برابرِ تقلبی → `SECRETS-INVALID` exit 1 ✓ · اجرای مجدد → کلیدهای تازهٔ متفاوت ✓ |
| مالکیت (کاربر واقعی `nimkat`) | شکست/رفع image-cache ✓ · نوشتن source رد ✓ · `.env` خوانده/نوشته نشود ✓ · بک‌اند فقط در data بنویسد ✓ · `next start` و `node` در شرایط مشابه systemd (env تزریق‌شده، HOME، مالکیت root) ✓ |
| Bootstrap سرتاسری | issue → ورود `200 admin` → consumed + پاک‌سازی توکن + رویداد بدون secret → بازیابی → غیرفعال‌شدن منطقی · OTP عمومی 503 ✓ |
| رفتارهای امنیتی | فایل‌نما 404 (`.env`/DB) · بدون CORS · Origin خصمانه 403 · خطای ساخت‌یافته بدون stack · rate-limit 429 · `COOKIE_SECURE=false` → خطای بوت · readiness بدون نشست 401 |
| نصب/اجرای بسته | `npm ci` ×۲ · بوت production (۱۱۴ جدول/۱۰ کاربر) · بیلد next (~۱۸s) · صفحات 200 + CSP · پایداری ری‌استارت `10:114` · بکاپ/بازیابی/کلیدغلط |

## ۳. مواردی که صرفاً بازبینی شدند

systemd units (اجرا/`daemon-reload`) · `nginx -t` و بارگذاری فازها · certbot و `renew --dry-run` · ufw · hardening SSH (کلید/`PermitRootLogin`) · cron واقعیِ سیستم (فقط lint + اعتبارسنجی ساختار و دسترسی‌ها) · به‌روزرسانی OS · رفتار journald در مقیاس واقعی.

## ۴. موارد نیازمند دسترسی/تصمیم مالک سرور

1. **SSH واقعی** (کلید روی سرور؛ بدون آن هیچ‌کدام از بخش‌های عملیاتی اجرا نشده و نخواهد شد) و پنجرهٔ زمانی نصب.
2. **DNS:** رکوردهای `mynimkat.com` و `www` به IP سرور (الان از سندباکس: `NXDOMAIN` — کنترل `github.com` پاسخ داد).
3. **TLS:** certbot پس از DNS؛ `nginx -t` در هر دو فاز.
4. **کلید Kavenegar + الگوی OTP** و **مرچنت Zarinpal** (بدون چاپ/ارسال کلید در هیچ چت/ticket).
5. **Bootstrap طبق بخش ۶ این گزارش**، سپس تغییر شمارهٔ admin seed از `09120000000`.
6. تصمیمات: ClamAV/Skyroom/Ollama · RPO/RTO · اطلاع‌رسانی شکست بکاپ · انتقال دادهٔ فعلی Render یا شروع تمیز · سیاست SSH/فایروال تکمیلی.

## ۵. SHA-256 بستهٔ Release و وضعیت تغییر

**وضعیت: تغییر کرده — با ثبت دقیق تغییرات (دلیل: مکانیزم Bootstrap باید داخل خودِ بسته باشد).**

| بسته | SHA-256 | وضعیت |
|---|---|---|
| `dist/nimkat-release-2641ae2.zip` | `084b2525172acf321d9d69cf0082cd7b886dd17d83baf33baf1da442bb02aa06` | **حفظ شد** (نسخهٔ قبلی، دست‌نخورده) |
| **`dist/nimkat-release-145a3cc.zip`** (فعلی) | **`c6099046051b2d8aafed40b7dea55c25988c8edb73989c2a6b598d6ffc3df6ac`** | **فعلی** · ۴۹٬۸۳۴٬۳۶۹ بایت · ۱۰۲۲ فایل · comment = `145a3cca18ba4bdfc7e2c135137de1d17458369d` |
| `dist/nimkat-release-145a3cc.SHA256SUMS.txt` | manifest ۱۰۲۲تایی | `sha256sum -c` همه OK |

**دقیقاً چه چیزی عوض شد:** کامیت `2641ae2` → `145a3cc` = فقط ۴ فایل مربوط به Bootstrap (جدول بند ۱.۰: +۲۹۱/−۱). هیچ تغییر دیگری در سورس، M43، نیمکت یا داده‌ها نشد. ZIPهای قدیمی (`3fb4fe5`, `73090dc`, `2641ae2`) به‌همراه manifest قبلی در `dist/` ماندند. راهنما **همان نام فایل** `INSTALL-UBUNTU-22.04-FINAL.md` را دارد و نسخهٔ سند خود را به ۱.۱ رسانده است.

## ۶. دستورالعمل دقیق Bootstrap اولیه مدیر (خلاصهٔ اجرایی — جزئیات: راهنما بخش ۷.۲)

```bash
# پیش‌نیاز: نخستین بوت موفق سرویس (ساخت seed و جدول‌ها) — سرویس بالا باشد.
cd /opt/nimkat/nimkat-release-145a3cc/backend
set -a && . ./.env && set +a
node scripts/bootstrap-admin.js issue        # خروجی: JSON با file — بدون هیچ مقدار کوکی
sudo cat /var/lib/nimkat/data/bootstrap.json # مقادیر فقط در همین ترمینال SSH (۶۰۰)
# مرورگر → DevTools → Cookies روی https://mynimkat.com:
#   nk_access  (path=/api,       HttpOnly, Secure, SameSite=Lax) ← «access»
#   nk_refresh (path=/api/auth,  HttpOnly, Secure, SameSite=Lax) ← «refresh»
#   nk_csrf    (path=/,          Secure, SameSite=Lax)           ← «csrf»
# سپس: پنل مدیریت → Integrations→پیامک (enabled + API Key + الگو) → تغییر شمارهٔ admin
node scripts/bootstrap-admin.js status       # پس از فعال‌شدن پیامک: issue برای همیشه رد می‌شود
```

**ضوابط:** توکن‌ها تصادفی/یک‌بارمصرف‌اند · نخستین ورود موفق، مکانیزم را مصرف و پاک می‌کند · با فعال‌شدن پیامک، صدور برای همیشه بسته می‌شود · بازیابی فقط «قبل از فعال‌شدن پیامک» و فقط با دسترسی محلی سرور · بدون endpoint عمومی، بدون OTP جعلی، بدون ثبت Secret در لاگ.

---

# وضعیت نهایی

# `INSTALL GUIDE VERIFIED WITH OWNER ACTIONS`

**توضیح:** هر سه مانع اجرایی (تولید Secret، Bootstrap، مالکیت Runtime) اصلاح و در سندباکس با تست مثبت/منفی و دریل سرتاسری اثبات شدند؛ راهنما (همان نام) بازنویسی و lint شد و بستهٔ `145a3cc` با manifest تأیید گردید. اجرای واقعی روی سرور کارفرما، DNS/TLS، کلیدهای خارجی و تغییر شمارهٔ admin همچنان **اقدام مالک** باقی می‌ماند — بنابراین این گزارش هیچ نصبی را روی سرور واقعی ادعا نمی‌کند.
