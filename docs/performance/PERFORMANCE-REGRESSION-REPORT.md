# PERFORMANCE-REGRESSION-REPORT.md — رگرسیون m35

> اصل مأموریت: **هیچ تستی حذف/ضعیف نشد، هیچ assertion/معیاری تغییر نکرد، هیچ قابلیت سالمی تضعیف نشد.** وضعیت قبل/بعد تست‌ها برابر است.

## ۱) باتری کامل نهایی (وضعیت نهایی build)

| تست | اجرا | نتیجه | لاگ |
|---|---|---|---|
| TypeScript | `npx tsc --noEmit` | **0 خطا** | build5 |
| Frontend build | `npm run build` | **exit 0** | `/tmp/nimkat-m35/build5.log` |
| Backend (node:test) | `npm test` | **147/147 pass** (شامل رگرسیون N+1 لیگ) | `battery-backend.log` |
| Frontend unit (vitest) | `npm test` | **127/127 pass · 15/15 فایل** (شامل `perf-budgets` بودجه260KB) | `battery-vitest2.log` |
| E2E (Playwright) | `npx playwright test --workers=1` | **121/121 pass** | `battery-e2e-final.log` |
| zz-ba3a8 (بنر/اسلایدر/نقشه — در همان121) | — | **12/12 ✓** | همان لاگ |
| `test.skip`/`it.skip` | grep | **0** | — |

**مجموع:147+127+121 =395 تست،0 شکست.** (m34: 147+127+121 — برابر.)

## ۲) تغییرات سورس m35 و پوشش تستی هرکدام

| تغییر | پوشش |
|---|---|
| PanelLayout CLS (۲ اصلاح) | E2E پنل‌ها (finance/panel/reports/club…) + اندازه‌گیری CLS |
| WebP + refها | vitest `perf-budgets` (بودجه تصاویر) + E2E blog/home + `m35-final` |
| SWR در پراکسی | E2E کامل (شامل B3/B4 که **باگ اولیهٔ SWR را گرفت و اصلاح شد**) + curl هدرها |
| هدرهای next.config | curl + E2E |
| fetchPriority hero | `m35-final` (home) + E2E home |
| N+1 لیگ | **backend club.test:65-66** + کل سوئیت backend |
| measure.mjs (+۳مسیر/فیلترها) | فقط ابزار اندازه‌گیری؛ بر خودِ محصول اثر ندارد |

## ۳) رگرسیون‌های مسیر طی کار (شفاف)

1. **vitest `perf-budgets`:** با افزودن WebP یک‌بار شکست (297,902>260,000). **معیار تغییر داده نشد**؛ در عوض PNGها lossless کوچک و WebPها با کیفیت بهینه شدند → **253,997≤260,000 سبز**.
2. **E2E B3/B4:** SWR روی `promotions/home` باعث stale شدن eligibility شد → **whitelist اصلاح شد (حذف promotions)**؛ تست دست‌نخورده ماند و حالا سبز است.
3. **E2E iframe (login-search-regression:39):** سه‌بار شکست خورد کاشف شد **پیکربندی کوکی سرور احراز** است نه کد m35: کوکی‌ها باید `COOKIE_SECURE=true COOKIE_SAME_SITE=none COOKIE_PARTITIONED=true` باشند تا در iframe بین‌دومی (localhost داخل127.0.0.1) پذیرفته شوند — با این پیکربندی **121/121** شد. (بدون تغییر هیچ assertion.)
4. **سه اجرای E2E اول به‌دلیل DB کهنه/مسیر نادرست env اجرا شدند** — فرایند اصلاح و با DB تازه + پیکربندی درست تکرار شد؛ نتیجهٔ معتبر = اجرای نهایی.

## ۴) سایر وعده‌های مأموریت

- ETag/304: ✅ بازسنجی امروز (`revalidate=304`).
- N+1: ✅ اسکن ایستا (119 کاندیدا مرور شد —1 مورد واقعی اصلاح شد) + بار پایدار.
- Index/Cache-invalidation:16 ایندکس موجود؛ invalidation کش مرورگر با max-age کوتاه+SWR (تغییر داده حداکثر60s تأخیر در مسیرهای whitelist — عامدانه و فقط برای محتوای عمومی).
- ابزارهای تحلیل: Lighthouse/Trace/BundleAnalyzer خارج از sandbox نبودند → **جایگزین:** CDP متریک کامل + تحلیل chunk فایل‌سیستمی + CSS coverage (مستند در AUDIT). این محدودیت اعلام می‌شود.
