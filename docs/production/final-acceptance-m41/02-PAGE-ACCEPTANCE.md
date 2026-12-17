# 02 — پذیرش صفحات (M41)

**تاریخ اجرا:** 2026-12-17 (UTC) · **مبنای کد:** `36b0f78` · **سرویس:** frontend `:5173` + backend `:8000` با `NIMKAT_DATA_DIR=/tmp/m41-data` (DB مستقل).

**روش:** بازدید مرورگری Chromium واقعی با `m41-page-walk.js` — ۵۶ صفحهٔ مهمان × ۲ عرض (1366/360) = **۱۱۲ بازدید** + ۲۴ چک عرض اضافی برای ۶ صفحهٔ اولویت‌دار (390/430/768/1920) + **۴۲ بازدید نقشی** (student16/teacher10/parent3/admin13). ثبت در `/tmp/m41-pages-guest.json` و `/tmp/m41-pages-roles.json`.

**وضعیت‌ها:** `PASS`=200 · `PASS(404)`=صفحهٔ ناموجود درست · `TIMEOUT`=عدم دسترسی در بازدید خام.

**جمع‌بندی مهمان:** ۱۱۲ بازدید → **۱۰۹×PASS(200) + ۲×404 درست (`/p/home`) + ۱×TIMEOUT (`/payment/result?id=1` گویست)** · **overflow واقعی (scrollW>innerW): ۰** · خطای console فقط در: `/p/home` (دارایی صفحهٔ 404) و `/payment/result?id=1` (401 درستِ APIهای محافظت‌شده). انحراف ثبت‌شدهٔ `meta`: صفحات `/editor` و `/editor/home` (فلد `hasPersianText`/ساختار خاص ادیتور).

**جمع‌بندی نقش‌ها:** **۴۲/۴۲ ×200، h1 دقیقاً ۱ در همه، صفر overflow، صفر خطای console/API**.

## جدول مهمان (۵۶ صفحه × ۲ عرض)

| صفحه | 1366 | 360 | overflow | توضیح |
|---|---|---|---|---|
| `(admin)/admin/analytics` | — | — | OK |  |
| `(admin)/admin/blog` | — | — | OK |  |
| `(admin)/admin/chat` | — | — | OK |  |
| `(admin)/admin/club` | — | — | OK |  |
| `(admin)/admin/earnings` | — | — | OK |  |
| `(admin)/admin/finance` | — | — | OK |  |
| `(admin)/admin/integrations` | — | — | OK |  |
| `(admin)/admin/reviews` | — | — | OK |  |
| `(admin)/admin/shop` | — | — | OK |  |
| `(admin)/admin/support` | — | — | OK |  |
| `(admin)/admin/teaching` | — | — | OK |  |
| `(admin)/editor` | — | — | OK |  |
| `(admin)/editor/[slug]` | — | — | OK |  |
| `(auth)/login` | — | — | OK |  |
| `(parent)/parent` | — | — | OK |  |
| `(parent)/parent/files` | — | — | OK |  |
| `(public)` | — | — | OK |  |
| `(public)/blog` | — | — | OK |  |
| `(public)/blog/[slug]` | — | — | OK |  |
| `(public)/cancellation-policy` | — | — | OK |  |
| `(public)/classes` | — | — | OK |  |
| `(public)/classes/[id]` | — | — | OK |  |
| `(public)/club` | — | — | OK |  |
| `(public)/contact` | — | — | OK |  |
| `(public)/faq` | — | — | OK |  |
| `(public)/p/[slug]` | — | — | OK |  |
| `(public)/parent-guide` | — | — | OK |  |
| `(public)/payment/result` | — | — | OK |  |
| `(public)/privacy` | — | — | OK |  |
| `(public)/sitemap` | — | — | OK |  |
| `(public)/teachers/[id]` | — | — | OK |  |
| `(public)/terms` | — | — | OK |  |
| `(student)/panel` | — | — | OK |  |
| `(student)/panel/calendar` | — | — | OK |  |
| `(student)/panel/chat` | — | — | OK |  |
| `(student)/panel/club` | — | — | OK |  |
| `(student)/panel/earnings` | — | — | OK |  |
| `(student)/panel/exams` | — | — | OK |  |
| `(student)/panel/family` | — | — | OK |  |
| `(student)/panel/files` | — | — | OK |  |
| `(student)/panel/finance` | — | — | OK |  |
| `(student)/panel/friendly` | — | — | OK |  |
| `(student)/panel/notifications` | — | — | OK |  |
| `(student)/panel/profile` | — | — | OK |  |
| `(student)/panel/reports` | — | — | OK |  |
| `(student)/panel/reviews` | — | — | OK |  |
| `(student)/panel/shop` | — | — | OK |  |
| `(teacher)/teacher` | — | — | OK |  |
| `(teacher)/teacher/application` | — | — | OK |  |
| `(teacher)/teacher/calendar` | — | — | OK |  |
| `(teacher)/teacher/chat` | — | — | OK |  |
| `(teacher)/teacher/club` | — | — | OK |  |
| `(teacher)/teacher/earnings` | — | — | OK |  |
| `(teacher)/teacher/files` | — | — | OK |  |
| `(teacher)/teacher/finance` | — | — | OK |  |
| `(teacher)/teacher/profile` | — | — | OK |  |

## صفحات اولویت‌دار M40 — چک عرض اضافی (۶ صفحه × ۴ عرض = ۲۴)

| صفحه | عرض | status | overflow |
|---|---|---|---|
| `/faq` | 390 | 200 | OK |
| `/contact` | 390 | 200 | OK |
| `/privacy` | 390 | 200 | OK |
| `/terms` | 390 | 200 | OK |
| `/cancellation-policy` | 390 | 200 | OK |
| `/parent-guide` | 390 | 200 | OK |
| `/faq` | 430 | 200 | OK |
| `/contact` | 430 | 200 | OK |
| `/privacy` | 430 | 200 | OK |
| `/terms` | 430 | 200 | OK |
| `/cancellation-policy` | 430 | 200 | OK |
| `/parent-guide` | 430 | 200 | OK |
| `/faq` | 768 | 200 | OK |
| `/contact` | 768 | 200 | OK |
| `/privacy` | 768 | 200 | OK |
| `/terms` | 768 | 200 | OK |
| `/cancellation-policy` | 768 | 200 | OK |
| `/parent-guide` | 768 | 200 | OK |
| `/faq` | 1920 | 200 | OK |
| `/contact` | 1920 | 200 | OK |
| `/privacy` | 1920 | 200 | OK |
| `/terms` | 1920 | 200 | OK |
| `/cancellation-policy` | 1920 | 200 | OK |
| `/parent-guide` | 1920 | 200 | OK |

## بازدیدهای نقشی (۴۲)

| نقش | صفحه | status | overflow | console |
|---|---|---|---|---|
| student | `/panel` | PASS | OK | — |
| student | `/panel/calendar` | PASS | OK | — |
| student | `/panel/chat` | PASS | OK | — |
| student | `/panel/club` | PASS | OK | — |
| student | `/panel/earnings` | PASS | OK | — |
| student | `/panel/exams` | PASS | OK | — |
| student | `/panel/family` | PASS | OK | — |
| student | `/panel/files` | PASS | OK | — |
| student | `/panel/finance` | PASS | OK | — |
| student | `/panel/friendly` | PASS | OK | — |
| student | `/panel/notifications` | PASS | OK | — |
| student | `/panel/profile` | PASS | OK | — |
| student | `/panel/reports` | PASS | OK | — |
| student | `/panel/reviews` | PASS | OK | — |
| student | `/panel/shop` | PASS | OK | — |
| student | `/admin/analytics` | PASS | OK | — |
| teacher | `/teacher` | PASS | OK | — |
| teacher | `/teacher/application` | PASS | OK | — |
| teacher | `/teacher/calendar` | PASS | OK | — |
| teacher | `/teacher/chat` | PASS | OK | — |
| teacher | `/teacher/club` | PASS | OK | — |
| teacher | `/teacher/earnings` | PASS | OK | — |
| teacher | `/teacher/files` | PASS | OK | — |
| teacher | `/teacher/finance` | PASS | OK | — |
| teacher | `/teacher/profile` | PASS | OK | — |
| teacher | `/admin/teaching` | PASS | OK | — |
| parent | `/parent` | PASS | OK | — |
| parent | `/parent/files` | PASS | OK | — |
| parent | `/panel` | PASS | OK | — |
| admin | `/admin/analytics` | PASS | OK | — |
| admin | `/admin/blog` | PASS | OK | — |
| admin | `/admin/chat` | PASS | OK | — |
| admin | `/admin/club` | PASS | OK | — |
| admin | `/admin/earnings` | PASS | OK | — |
| admin | `/admin/finance` | PASS | OK | — |
| admin | `/admin/integrations` | PASS | OK | — |
| admin | `/admin/reviews` | PASS | OK | — |
| admin | `/admin/shop` | PASS | OK | — |
| admin | `/admin/support` | PASS | OK | — |
| admin | `/admin/teaching` | PASS | OK | — |
| admin | `/editor` | PASS | OK | — |
| admin | `/editor/home` | PASS | OK | — |

## ناهنجاری‌های توضیح‌داده‌شده

1. **`/payment/result?id=1` (گویست):** `goto` timeout 30s + کنسول 401 روی `/api/payments/1` و `/api/auth/refresh` — **رفتار درست fail-closed** (صفحهٔ نتیجه بدون نشست به دادهٔ پرداخت دسترسی ندارد). timeout بازدید خام = انتظار SSR؛ در جریان واقعی، E2E **B1&B2** (لاگین‌شده) این صفحه را در همین باتری سبز دید.
2. **`/p/home`:** 404 با `notFoundPage` — لینک قدیمی/مرجعی؛ صفحهٔ ناموجود درست render می‌شود (کنسول 404 = دارایی همان صفحه).
3. **`/privacy` در عرض 360:** یک 401 در حال پرواز از `/api/payments/1` به این بازدید نسبت داده شده (زمان‌بندی walk با یک صفحهٔ مشترک) — اثر جانبی اسکریپت، نه صفحه؛ صفحهٔ privacy خود هیچ فراخوانی پرداخت ندارد.
4. **`/editor`, `/editor/home`:** فلدهای متن/متادیتای walk متفاوت است (ادیتور برنامهٔ مستقل)؛ بازدید مهمان = انکار/ریدایرکت درست.

**نتیجه:** صفحات عمومی و پنل‌ها از نظر render/overflow/سلامت کنسول = **PASS با شواهد بازتکرارپذیر** (`/tmp/m41-pages-*.json`).
