# PERFORMANCE-OPTIMIZATION-REPORT.md — اقدامات بهینه‌سازی m35

> پیش‌شرط: baseline ثبت شد (`perf/m35-baseline.json`، HEAD=`e2467c2` tree تمیز). هر تغییر با build+restart+تست انجام شد. rollback = بازگشت به `e2467c2`.

## الف) تغییرات اجراشده (همراه با شواهد)

### 1) رفع CLS پنل — دو اصلاح (`frontend/src/layouts/PanelLayout.jsx`)
- **ریشهٔ اثبات‌شده (DOM-dump):** دکمهٔ کیف پول با رسیدن `summary` از «مشاهده» به «۴٬۹۶۰٬۰۰۰ تومان» باز می‌شد → عرض ستون flex:1 عنوان از۸۶ به۴۰px → wrap زیرعنوان (+41px) → کل `.panel-top` از153 به193px → shift همهچیز. (شاخهٔ دوم: ویجت‌های `.side-user-completion/.side-user-metrics` که پس از mount مشروط اضافه می‌شدند.)
- **اصلاح:** رندر همیشگی ویجت‌ها با placeholder «—» + `whiteSpace:nowrap` روی زیرعنوان/عنوان `panel-top`.
- **نتیجه:** league@768 CLS **0.2587→0.0604** · student-chat@768 **0.1584→0.0538** · student-panel@768 **0.077→0.0021** · chat mobile **0.085→0.0443** · **اجراهای >0.1: از۴ به۰** · میانگین کل **0.0179→0.0077**.

### 2) تصاویر کاور بلاگ: PNG→WebP (`frontend/public/images/blog/*` + ۳ فایل مصرف‌کننده)
- ۴ کاور با `convert` به WebP (q70 از PNG بهینه‌شده) تبدیل شدند: **~45KB→~13.5KB هرکدام**؛ PNGها lossless re-encode شدند (178,808→154,076B) چون همچنان `og:image` از PNG استفاده می‌کند (سازگاری شبکه‌های اجتماعی حفظ شد).
- ref های `<img>` در `BlogTeasers.jsx` و `blog/page.tsx` و `blog/[slug]/page.tsx` (۸ مورد) به `.webp` تغییر کرد؛ **خط۲۷ (helper) و خط�573 (og:image) عمداً PNG ماندند.**
- **بودجهٔ موجود `perf-budgets.test.ts` (public/images≤260,000B) تغییری نکرد** و سبز است: **253,997B**.
- اثبات: home سرد **840,980→748,195B (−92.8KB / −11%)**؛ بازبینی بصری `study.webp` بدون افت محسوس.

### 3) SWR برای APIهای عمومی (`frontend/src/app/api/[...path]/route.ts`)
- GETهای فقط-خواندنیِ عمومیِ یکسان‌برای-همه با `public, max-age=60, stale-while-revalidate=600`: `testimonials`, `club/catalog`, `blog*`, `teachers/distribution`, `pages/*`. بقیه `private, no-cache` (پابرجا).
- **تعدیل پس از تست:** `promotions/home` از لیست حذف شد چون E2E (B3/B4) نشان داد eligibility اولین رزرو باید فوراً تغییر کند و پاسخ بین کاربران متفاوت است — **تست، بهینه‌سازی را درست محدود کرد؛ معیار تغییر نکرد.**

### 4) هدر cache برای استاتیک (`frontend/next.config.ts`)
- `/images/:path*` و `/icons/:path*`: `public, max-age=604800, stale-while-revalidate=86400` (مثل فونت‌ها؛ immutable نشد چون نام‌ها هش‌نشده‌اند).

### 5) fetchpriority عنصر LCP (`frontend/src/views/Home.jsx`)
- شواهد baseline: LCP خانه = `IMG.hero-photo photo-2` ولی `fetchPriority=high` روی `photo-1` بود → به photo-2 منتقل/افزوده شد.

### 6) رفع N+1 در لیگ (`backend/src/modules/club/index.js`)
- `/api/club/league` قبلاً به‌ازای هر کاربر داوطلب یک کوئری ledger می‌زد (1+N). حالا یک بارگیری واحد + همان فیلتر `period()` قبلی در JS — **نتایج عیناً یکسان** (تست‌های `tests/club.test.js:65-66` پوشش رگرسیون).
- تأیید: **backend 147/147**.

### 7) ابزارهای جدید (بدون وابستگی خارجی)
- `perf/load-test.mjs` — بار (public+quote+داشبورد احرازشده؛ Burst+Soak).
- `perf/compare.py` — جدول قبل/بعد از JSONها · `perf/css-coverage.mjs` — پوشش CSS · `perf/debug-iframe.mjs` — اشکال‌زدایی iframe.

## ب) موارد بررسی‌شده و **بدون اجرا — فقط گزارش** (مطابق بند۴۰: ناسازگار/پرریسک)

| مورد | چرا اجرا نشد |
|---|---|
| اسپلیت عمیق‌تر چانک اپ (9104=256KB) | بازسازی چانک‌بندی = ریسک رگرسیون بزرگ؛ LCP/TBT فعلی از مرزها فاصله دارد |
| ارتقای React/Next | ریسک معماری بالا؛ خارج از مأموریت بهینه‌سازی کم‌ریسک |
| بازنویسی به React Server Components | بازنویسی پنل‌های client-heavy = پروژهٔ جدا |
| FTS5 برای جست‌وجو | حجم فعلی کلاس‌ها با فیلتر JS کافی است (p95 پایدار) |
| تبدیل OFFSET→cursor (۱۸ مورد) | در حجم فعلی بدون اثر محسوس؛ تغییر لایه صفحه‌بندی = ریسک |
| preload تصویر hero | LCP در HTML اولیه SSR کشف می‌شود؛ fetchPriority کافی است |
| srcset چند اندازه | منابع تک‌اندازه داریم (اول باید چند اندازه تولید شود) |
| Stream کردن جواب AI | `answer.js` با stream:false + بدون Ollama قابل‌تست نیست (گزارش در AI) |
| CDN/زیرساخت پولی | **ممنوع** (محدودیت مأموریت) |
| کاهش فونت‌ها/حذف motion | مصرف واقعی دارند؛ حذف = تضعیف قابلیت |

## ج) اعداد کلان قبل/بعد (میانه/میانگین، lab)

| شاقدار | قبل | بعد |
|---|---|---|
| CLS میانگین (۱۲۰/۱۱۶ اجرا) | 0.0179 | **0.0077** |
| CLS بدترین | 0.2587 | **0.0850** |
| اجراهای CLS>0.1 | 4 | **0** |
| home سرد desktop (بایت) | 840,980 | **748,195** |
| LCP میانه | 240ms | 264ms (نویز ±؛ همه ≪2500) |
| TBT میانگین | 1.4ms | 2.7ms (کف نویز؛ ≪200) |
| RPS سقف (2 هسته) | — | ~336 (صفر خطا تا۱۰۰ همزمان) |
