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
- **متغیرهای staging (پروفایل غیر-production، سازگار با smoke):** `NODE_ENV=development`, `NIMKAT_OTP_IP_LIMIT=500` (فعال‌سازی devCode برای آزمون), `COOKIE_SECURE=true COOKIE_SAME_SITE=none COOKIE_PARTITIONED=true`, `APP_ORIGINS=<دامنهٔ staging فرانت>`, `PUBLIC_SITE_URL=<دامنهٔ staging>` و در فرانت `SITE_URL=<دامنهٔ staging>` — فهرست کامل: `ENV-VARIABLES.md`. بدون SMS/درگاه/ClamAV واقعی (ممنوع به‌موجب بند ۷).

## ۴. پشتیبان از اطلاعات و تنظیمات موجود

- مخزن/branch: در گیت و روی remote پشتیبان است (`d64dda9` روی `origin/arena/a0252607-nimkat`) — چیزهایی که تغییر خواهند داد فقط فایل‌های RC جدید است؛ rollback گیت‌سطحی بی‌خطر.
- تنظیمات سرویس Demo در Render: **از این‌جا قابل پشتیبان‌گیری نیست** (بدون دسترسی) ⇒ پیش از هر تغییر آیندهٔ Demo، مالک باید از داشبورد Render خروجی Env Groups و Export دیتابیس بگیرد.

## ۵. هزینه و محدودیت زیرساخت

- مسیر پیشنهادی staging: **۲ یا ۱ سرویس Web رایگان جدید** (بدون دامنهٔ جدید، بدون PostgreSQL پولی) ⇒ بدون هزینه. هر تغییر پولی (Persistent Disk، دامنهٔ اختصاصی، سرویس paid) → **توقف و تأیید مالک**.
- اجرای Deploy/Smoke از سندباکس ایجنت: غیرممکن (بلاک شبکه) ⇒ یا مالک اجرا می‌کند، یا خروجی را به ایجنت می‌دهد.

## ۶. دو گزینهٔ اجرا (انتخاب با مالک)

**گزینه A (توصیه‌شده — بدون هزینه):** مالک در داشبورد Render یک سرویس Web جدید «nimkat-staging» می‌سازد:
- Repo: `shimmercode/nimkat` · Branch: `arena/a0252607-nimkat` · Commit: `d64dda9` (Auto-Deploy خاموش؛ Deploy Commit دستی)
- Runtime: Node · Build: `cd frontend && npm ci --ignore-scripts && npm run build` · Start: `cd frontend && npm start`
- Env: طبق بند ۳ + `BACKEND_INTERNAL_PORT=8000`
- سپس `staging-smoke.sh` را روی دامنهٔ staging اجرا (خودش PASS/FAIL/BLOCKED هر بند را چاپ می‌کند) و خروجی به ایجنت برمی‌گرداند؛ ایجنت گزارش نهایی را صادر می‌کند.

**گزینه B:** مالک کلید API با محدودهٔ staging (بدون دسترسی به سرویس Demo) فراهم و مسیر شبکهٔ سندباکس را باز می‌کند — در وضعیت فعلی فایروال، اجرای خودکار همچنان ممکن نیست.

## ۷. Rollback

- چون هیچ تغییری انجام نشده: چیزی برای بازگرداندن نیست.
- پس از هر deploy آیندهٔ staging: Rollback = Deploy Commit قبلی در داشبورد (immutable deploys Render).
- Demo: هیچ لمسی نشده؛ وضعیت آن بدون تغییر است.
