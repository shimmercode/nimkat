# برنامهٔ استقرار Staging — Nimkat `v1.10.0-rc.1` (بند «قبل از Deploy» — بدون انجام هیچ تغییری)

**وضعیت: متوقف‌شده پیش از هر تغییر (STOP-BEFORE-CHANGE).** این سند فقط شناسایی و برنامه است.

## ۱. شناسایی سرویس‌ها و ارتباط Frontend/Backend

| موضوع | واقعیت (از شواهد مخزن) |
|---|---|
| سرویس‌های Render شناخته‌شده | فقط یک مرجع در کد: `https://nimkat-backend.onrender.com` (fallback SSR در ۳ فایل فرانت: `blog.ts`، `pages.ts`، `route.ts`) — این همان **سرویس Demo فعلی** است |
| سرویس staging مستقل | **وجود ندارد** — هیچ render.yaml، Blueprint، workflow CI یا مرجعی به سرویس دوم در مخزن نیست |
| معماری استقرار RC | **تک‌سرویسی**: `npm start` فرانت (`start-render.cjs`) بک‌اند embedded (کپی‌شده در build از `backend/src` به `frontend/.backend-runtime`) را روی `BACKEND_INTERNAL_PORT` بالا می‌آورد و Next روی `$PORT` سرو می‌شود — پروکسی `/api/*` داخلی |
| دسترسی ایجنت از سندباکس | **مسدود**: `curl https://api.render.com` → `SSL_ERROR_SYSCALL` (exit 35؛ فایروال سندباکس فقط github/npm/pypi را مجاز می‌داند)؛ هیچ `RENDER_API_KEY`/CLI/کانکتور Render موجود نیست |
| نتیجه | **اجرای Deploy از داخل این سندباکس غیرممکن است** و هیچ محیط staging مستقلی نیز برای «جایگزینی» وجود ندارد ⇒ طبق بند ۶ دستور مالک، پیش از هر تغییر متوقف شد |

## ۲. اثر احتمالی Deploy روی Demo فعلی

- اگر RC روی همان سرویس Demo deploy شود (کاری که انجام **نشد**):
  1. کد Demo بازنویسی می‌شود؛ بدون trio کوکی و `NIMKAT_SECRET/SETTINGS_KEY` درست، ریسک **بوت نشدن** سرویس (خطای کلیدها) → قطعی Demo.
  2. دیتابیس SQLite موجود Demo با اسکیمای جدید باز می‌شود — ریسک تغییر داده؛ پشتیبان‌گیری از دیسک Render از این‌جا ممکن نیست.
  3. فرانت Demo به `nimkat-backend.onrender.com` وابستگی SSR دارد — تغییر این سرویس، Demo را در هر حال تحت‌تأثیر قرار می‌دهد.
- **نتیجه:** جایگزینی Demo با Staging ممنوع است؛ staging باید **سرویس جدید جداگانه** باشد.

## ۳. نیازمندی‌های Persistent Disk و متغیرها

- **Disk:** در پلن رایگان Render دیسک موقت است → دیتابیس staging با هر restart/deploy از seed ساخته می‌شود. برای Smoke کافی است؛ برای دادهٔ واقعی، Persistent Disk (پولی) لازم است ⇒ **نیازمند تأیید هزینه از مالک**.
- **متغیرهای staging (پروفایل غیر-production، سازگار با smoke):** `NODE_ENV=development`, `NIMKAT_OTP_IP_LIMIT=500` (فعال‌سازی devCode برای آزمون), `TRUST_PROXY=1` (اجباری — start-render خودکار ست می‌کند؛ سقف per-IP صحیح), `COOKIE_SECURE=true COOKIE_SAME_SITE=none COOKIE_PARTITIONED=true`, `APP_ORIGINS=<دامنهٔ staging فرانت>`, `PUBLIC_SITE_URL=<دامنهٔ staging>` و در فرانت `SITE_URL=<دامنهٔ staging>` — فهرست کامل: `ENV-VARIABLES.md`. بدون SMS/درگاه/ClamAV واقعی (ممنوع به‌موجب بند ۷).

## ۳.ب. تنظیمات دقیق سرویس Staging (تأییدشده با اجرای واقعی، نه صرفاً نام دستورات)

| مورد | مقدار دقیق | یادداشت |
|---|---|---|
| Repository | `shimmercode/nimkat` | — |
| Branch | `arena/a0252607-nimkat` | Auto-Deploy خاموش |
| Commit | **`56ac3d8258b42a9b25026568df8a7e644fc35c7d`** (کامیت ممیزی امنیتی — مبنای مصوب staging) — نه `d64dda9`/`fccf0f4` (ناقص: فیکس تماس + coercion در بعد وجود دارند) | پین‌شده به‌صورت پیش‌فرض در `render-create-staging.sh` (`NIMKAT_STAGING_COMMIT` برای بازنویسی) |
| Root Directory | `frontend` | — |
| Build Command | `npm ci --ignore-scripts && npm run build` | `npm run build` شامل `prepare-embedded-backend.cjs` است → بک‌اند embedded کپی می‌شود (اجرای واقعی PASS) |
| Start Command | `npm start` | = `node scripts/start-render.cjs`؛ **`npx start` کار نمی‌کند** (تست شد — bin ندارد)؛ اجرای واقعی: بک‌اند embedded روی `127.0.0.1:$BACKEND_INTERNAL_PORT` + Next روی `$PORT` |
| Port / Health Check | Port=`$PORT` (پیش‌فرض Render)؛ Health Check Path=`/` | Next `/` → 200 |
| ارتباط FE↔BE | پروکسی داخلی `/api/*` → `127.0.0.1:BACKEND_INTERNAL_PORT` (پیش‌فرض 8000)؛ بک‌اند فقط loopback (`BIND_HOST=127.0.0.1` توسط start-render) — تنها `$PORT` از بیرون دیده می‌شود | بک‌اند مستقیم از اینترنت در دسترس نیست (ایزوله شبکه) |
| Env (بخش staging) | جدول بند ۳ + `TRUST_PROXY=1` | `NIMKAT_SECRET/SETTINGS_KEY` در پروفایل development اجباری نیست؛ برای آماده‌سازی prod: طبق SETUP.md |
| Persistent Disk | **نداده شود در smoke** — دیسک موقت کافی است؛ در صورت نیاز دادهٔ ماندگار: Disk پولی → تأیید مالک | SQLite تک‌فایل؛ WAL؛ مسیر `NIMKAT_DATA_DIR` |
| CORS / Cookie | `APP_ORIGINS=<دامنهٔ staging>` + trio `COOKIE_SECURE/SAME_SITE=none/PARTITIONED` | تست 403 evil-origin در smoke |
| Rollback | Deploy Commit قبلی در داشبورد (immutable deploys) | هیچ وابستگی migration ندارند (SQLite خودکار) |

## ۴. پشتیبان از اطلاعات و تنظیمات موجود

- مخزن/branch: در گیت و روی remote پشتیبان است (`d64dda9` روی `origin/arena/a0252607-nimkat`) — چیزهایی که تغییر خواهند داد فقط فایل‌های RC جدید است؛ rollback گیت‌سطحی بی‌خطر.
- تنظیمات سرویس Demo در Render: **از این‌جا قابل پشتیبان‌گیری نیست** (بدون دسترسی) ⇒ پیش از هر تغییر آیندهٔ Demo، مالک باید از داشبورد Render خروجی Env Groups و Export دیتابیس بگیرد.

## ۵. هزینه و محدودیت زیرساخت

- مسیر پیشنهادی staging: **۲ یا ۱ سرویس Web رایگان جدید** (بدون دامنهٔ جدید، بدون PostgreSQL پولی) ⇒ بدون هزینه. هر تغییر پولی (Persistent Disk، دامنهٔ اختصاصی، سرویس paid) → **توقف و تأیید مالک**.
- اجرای Deploy/Smoke از سندباکس ایجنت: غیرممکن (بلاک شبکه) ⇒ یا مالک اجرا می‌کند، یا خروجی را به ایجنت می‌دهد.

## ۶. مسیرهای اجرا (به‌روز — مبنای مصوب: `56ac3d8258b42a9b25026568df8a7e644fc35c7d`)

اجرای deploy از سندباکس ایجنت **غیرممکن** است (پروب ۲۰۲۶-۱۲-۰۶: `api.render.com` و `onrender.com` هر دو exit 35 — فایروال egress؛ بدون `RENDER_API_KEY`؛ کانکتور Render در Arena موجود نیست). سه مسیر سازگار با مجوز:

- **مسیر A — توصیه‌شده (کلید هرگز از ماشین مالک خارج نمی‌شود):** اسکریپت آمادهٔ `render-create-staging.sh` — روی هر ماشین متصل اجرا کنید:
  `export RENDER_API_KEY=... && ./render-create-staging.sh` (یا اول `--dry-run`).
  اسکریپت **فقط سرویس جدید می‌سازد** (در صورت وجود هم‌نام: توقف بدون تغییر)، §۳.ب را دقیق پیاده می‌کند، Commit را به `56ac3d8` پین می‌کند، auto-deploy غیرپین‌شده را لغو می‌کند، env دومرحله‌ای را با دامنهٔ واقعی ست می‌کند، منتظر live می‌ماند و سپس health + `staging-smoke.sh` + باتری امنیتی را اجرا و خلاصهٔ گزارش می‌دهد. **پچ‌شده طبق ممیزی امنیتی (F1/F1b/F2b/F2c/F3/F4 — کلید در argv/process list نیست، redact تقویتی، PATCH+fallback واقعی، trap پاک‌سازی)**؛ هش‌های معتبر در پیوست ه `RENDER-KIT-SECURITY-AUDIT.md`؛ رأی جاری ممیزی: APPROVED FOR MANUAL EXECUTION.
- **مسیر C — GitHub Actions (اختیاری؛ نیازمند اقدام دستی مالک):** توکن ایجنت اجازهٔ push فایل workflow ندارد (remote rejected — ثبت شد)؛ بنابراین فایل آماده به‌صورت آرتیفکت بی‌اثر در `staging-deploy.workflow.yml` همین پوشه است. فعال‌سازی: مالک آن را به `.github/workflows/staging-deploy.yml` کپی و با دسترسی خودش push می‌کند، سپس secret با نام `RENDER_API_KEY` را در تنظیمات Actions مخزن اضافه می‌کند (مسیر امن؛ هرگز در چت نمی‌آید)؛ اجرا فقط با `workflow_dispatch` + گارد تأیید؛ خروجی artifact می‌شود. توجه: مخزن عمومی است → لاگ‌ها عمومی‌اند (URL staging در لاگ دیده می‌شود؛ کلید هرگز).
- **مسیر B — باز شدن egress سندباکس به `api.render.com`/`*.onrender.com` + فراهم شدن کلید:** در وضعیت فعلی فایروال پلتفرم، غیرممکن است.
- پس از هر مسیر: خروجی کامل (بدون secret) به ایجنت برگردد تا گزارش ده‌بندی + رجیستری تکمیل شود. Staging فقط پس از سبز بودن آزمون‌های واقعی «تأییدشده» اعلام می‌شود، نه صرفاً به‌دلیل موفقیت deploy.

## ۷. Rollback

- چون هیچ تغییری انجام نشده: چیزی برای بازگرداندن نیست.
- پس از هر deploy آیندهٔ staging: Rollback = Deploy Commit قبلی در داشبورد (immutable deploys Render).
- Demo: هیچ لمسی نشده؛ وضعیت آن بدون تغییر است.
