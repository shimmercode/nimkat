# 10 — Performance & Stability (M42)

- **محیط:** backend `:8000` + FE `:5173` (Local) · commit `af36cf9` · **Local ≠ سرور Render واقعی** (اعداد اینجا فقط مبنای مقایسهٔ نسبی‌اند)
- **ابزارها:** `evidence/harness/soak.mjs` · `burst.mjs` · بازاستفادهٔ `m41-perf.mjs` · شواهد: `m42-soak.json` / `m42-burst.json` / `m42-perf.json`

## P-M42-01 — اجرای پایدار ≥۳۰ دقیقه (Soak)

| فیلد | مقدار |
|---|---|
| Test ID | P-M42-01 |
| مراحل | بار مخلوط پیوسته (~۱۰ rps: ۶ صفحه + ۴ API در ثانیه) به مدت ۳۰ دقیقه با نمونه‌گیری هر ۱۰ ثانیه |
| Expected | صفر 5xx؛ رشد کنترل‌شدهٔ حافظه؛ WAL پایدار؛ لاگ بدون انفجار |
| Actual | **30.02 دقیقه · 16,920 درخواست · 15,228 موفق · err5xx=0 · 1692 4xx (همه از `/pricing` = مسیر ناموجود در لیست صفحاتِ خودِ harness — نه محصول)** · p50=32ms p95=79ms p99=108ms · RSS backend 119→113MB (بدون رشد) · FE 237→273MB · **WAL ثابت 4040KB** (checkpoint سالم) |
| وضعیت | **PASS** |
| مدرک | `evidence/results/m42-soak.json` |
| شدت | — |
| بازتولید | `SOAK_MIN=30 node harness/soak.mjs` |
| پیامد کاربر | پایداری بلندمدت محلی تأیید شد |
| پیشنهاد | تکرار همین تست روی سرور واقعی پس از deploy (اینجا Render نیست) |

## P-M42-02 — موج‌های هم‌زمان 10/50/100/250

| N | wall | کدها | p95 | RSS |
|---|---|---|---|---|
| 10 | 159ms | 200×9 + 404×1 | 111ms | 114→114MB |
| 50 | 257ms | 200×43 + 404×7 | 249ms | 114→114MB |
| 100 | 602ms | 200×85 + 404×15 | 577ms | 114→115MB |
| 250 | 1509ms | 200×213 + 404×37 | 1391ms | 115→118MB |

- **وضعیت: PASS** — صفر 5xx در همهٔ موج‌ها؛ رشد خطی زمان؛ تغییر RSS ≤4MB. (4xxها همان `/pricing` غایب در لیست harness.)

## P-M42-03 — تأخیر warm و مقایسه با M35/M41

| مسیر | p50 | p95 |
|---|---|---|
| `/` | 10ms | 12ms |
| `/classes` | 8ms | 19ms |
| `/classes/1` | 16ms | 26ms |
| `/blog` | 13ms | 19ms |
| صفحات سبک (faq/login/support) | 2ms | 3-5ms |
| `/api/health` | 1ms | 2ms |
| `/api/promotions/home` | 1ms | 9ms |

- هم‌زمانی 20/50: 197ms/516ms، همه 200.
- **مقایسه:** M41 = p50 2-11ms / p95 ≤13ms · M42 = p50 2-16ms / p95 ≤26ms (تفاوت جزئی در حالی که ۵ instance و soak همزمان فعال بودند — شرایط سنگین‌تر از M41؛ هم‌ردیف و بدون مسئله). M35: اعداد در اسناد M35 (مقایسهٔ کیفی: بدون بدتر شدن محسوس).
- **وضعیت: PASS** (Local؛ تعمیم به Render ممنوع).

## P-M42-04 — منابع: lock/busy/رشد لاگ/5xx

- `SQLITE_BUSY` / `database is locked` / `SQLITE_LOCKED` در لاگ اجراها و باطری: **0**.
- 5xx در کل دوره (باطری + journeys + integrity + concurrency + security + files + financial + recovery + UX + soak + burst): **0 غیرمنتظره** (استثنای شناخته‌شده: 503های fail-closed پرداخت/ClamAV که خودِ رفتار مورد انتظارند).
- لاگ backend: خطوط `API error: ...` بدون stack و بدون secret؛ **مشاهدهٔ P3:** بعضی خطوط فقط `API error: Error` بدون context مسیر (B-42-03).

## نتیجهٔ بخش
پایداری محلی ۳۰ دقیقه‌ای + موج‌های ۲۵۰تایی بدون شکست؛ **این اعداد عملکرد Render نیستند.**
