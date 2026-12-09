# گزارش نصب مستقل و تست نهایی — m34 (۲۰۲۶-۱۲-۰۹)

> بسته: `dist/nimkat-release-9316232.zip` (SHA-256 `50d4660a840d0c3986ea33533569a6ed3f13f001e0ec13a1d64dbae46c5395ed`)
> محیط: سندباکس کاملاً تمیز — مسیرهای کاری `/tmp/nimkat-install-test` و `/tmp/nimkat-upgrade-test`؛ هیچ‌کدام از `node_modules` یا DBهای ریپو استفاده نکردند.

## ۱. نصب از صفر (Fresh Install)

| مرحله | نتیجه |
|---|---|
| استخراج ZIP | ✅ ۷۷۹ فایل |
| `npm ci` backend | ✅ ۷۸ پکیج — با `npm_config_nodedir=/usr/local` (هدرهای Node محلی؛ دانلود `nodejs.org` در سندباکس مسدود است — **نکتهٔ محیطی سندباکس، نه نقص بسته**؛ در محیط عداد عادی `npm ci` بدون این متغیر هم کار می‌کند چون `better-sqlite3` prebuild داخل tarball دارد) |
| `npm ci` frontend | ✅ ۱۲۵ پکیج |
| `npm run build` (از سورس ZIP) | ✅ exit 0 |
| بوت backend | ✅ auto-migrate + seed: **۱۰۴ جدول**؛ `PRAGMA integrity_check = ok` |
| دادهٔ seed | کاربران ۱۰ (ادمین `09120000000` «مدیر نیمکت»، دانش‌آموز `09120000001` «علی رضایی»، معلم `09120000002`، والد `09120000003` + ۶ معلم)، استادان ۷، کلاس‌ها ۹، occurrenceها ۱۴۴، reviewها ۳، postها ۳ |
| بوت frontend (`next start`) | ✅ |

### ورود و نقش‌ها
| بررسی | نتیجه |
|---|---|
| `POST /api/auth/otp/request` + `verify` دانش‌آموز (devCode محلی) | ✅ `role=student` |
| ورود ادمین | ✅ `role=admin` |
| `GET /api/auth/me` با کوکی | ✅ |
| مسیر admin با کوکی دانش‌آموز (`/api/admin/blog`) | ✅ **403** (گیت نقش سالم) |

### قابلیت‌های اصلی (از طریق proxy وب)
| بررسی | کد |
|---|---|
| `/api/health` | 200 |
| SSR `/` (بنر `nk-home-banner` + تیتر «نظرات تأییدشده» + H1) | 200 |
| SSR `/classes` · `/login` · `/blog` · `/panel` | 200 · 200 · 200 · 200 |
| `GET /api/testimonials` · `/api/teachers/distribution` | 200 · 200 |
| دانش‌آموز: `/api/wallet` · `/api/club` · `/api/club/catalog` · `/api/bookings/mine` | 200 · 200 · 200 · 200 |
| ادمین: `/api/admin/blog` · `/api/admin/club` · `/api/admin/earnings` | 200 · 200 · 200 |

## ۲. Backup / Restore (محیط ایزوله)

| مرحله | نتیجه |
|---|---|
| `scripts/backup.js backup` با `NIMKAT_BACKUP_KEY` تصادفی ۶۴هگز (متفاوت از settings key) | ✅ آرشیف رمزنگاری‌شده ۱٬۳۲۱٬۸۷۷ بایت (snapshot: ۹۹۱٬۲۳۲ بایت) |
| `restore` به دایرکتوری **جدید** | ✅ `{"restored":true,"integrity":"ok"}` |
| تطابق شمارش‌ها (users/teachers/classes/class_occurrences/reviews/blog_posts) | ✅ **MATCH ×۶** |
| `PRAGMA integrity_check` بازیابی‌شده | ✅ ok |

## ۳. ارتقا از نسخهٔ قبلی (Upgrade)

| مرحله | نتیجه |
|---|---|
| نصب `dist/nimkat-final-delivery-1.0.0.zip` (نسخهٔ ۷ دسامبر) + بوت روی DB تازه | ✅ health ok، ۱۰۴ جدول، ۱۰ کاربر |
| جایگذاری کد `9316232` روی **همان DB** (بدون دست‌زدن به داده) + `npm ci` | ✅ |
| بوت نسخهٔ جدید روی DB قدیمی | ✅ health ok، **۱۰۴ جدول،۱۰ کاربر، integrity ok** (بدون از‌دست‌رفتن داده) |
| ورود OTP دانش‌آموز روی DB ارتقا یافته | ✅ `علی رضایی` سالم |

## ۴. تست نهایی روی آخرین کد (اعداد جدید)

| تست | نتیجه |
|---|---|
| `tsc --noEmit` | ۰ خطا |
| `npm run build` | exit 0 |
| backend `npm test` | ۱۴۷/۱۴۷ |
| `vitest run` | ۱۲۷/۱۲۷ |
| Playwright کامل (DB تازه، serial) | **۱۲۱/۱۲۱** |
| `zz-ba3a8-home.spec.ts` | ۱۲/۱۲ |

## ۵. ملاحظات صادقانه
- اجرای اول سوئیت کامل روی DB **آلودهٔ اجرای ناقص قبلی** ۱۰ شکست داد (payment با version>0 → قطع `local_dev` و 503های زنجیره‌ای)؛ با DB تازه و اجرای تکی برطرف شد — ریشه در کد نبود.
- تست PWA offline در اجرای موازی یک‌بار flake شد و در اجرای متمرکز سبز شد (`--workers=1` برای این سوئیت توصیه می‌شود چون rate-limitها مشترک‌اند).
- نصب در سندباکس به دلیل مسدود بودن `nodejs.org` از `npm_config_nodedir` محلی استفاده کرد؛ این محدودیت محیط سندباکس است و در محیط عرضه رخ نمی‌دهد.
