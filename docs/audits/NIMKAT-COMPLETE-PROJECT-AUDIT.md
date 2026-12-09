# ممیزی کامل و مستقل پروژهٔ Nimkat — از اولین روز تا آخرین کامیت

> **تاریخ اجرا:** ۲۰۲۶-۱۲-۰۶ (UTC) · **شاخه:** `arena/a0252607-nimkat` · **HEAD:** `3b7b040` (۲۰۲۶-۱۲-۰۸ ۲۲:۵۲ +۰۳۳۰)
> **ماهیت:** ممیزی read-only. هیچ کد، تست، Migration، داده، فایل یا وضعیت Git/سرویسی در این مأموریت تغییر نکرد؛ تنها خروجی، همین گزارش است.
> **استاندارد شواهد:** هر ادعا با مسیر+خط، SHA، خروجی تست یا ساختار مستند شده است. جایی که مدرک وجود ندارد، صریحاً **«تأیید نشده»** نوشته شده. هیچ عددی از گزارش‌های قبلی بدون بازبینی تکرار نشده است.

---

## ۱. خلاصهٔ اجرایی

- **چه ساخته شده:** یک پلتفرم آموزش خصوصی کامل (Next.js 16 + Express + SQLite، RTL فارسی) با ۵۶ صفحه، ۲۱۹ مسیر API (شمارش خودم با `grep app.<method>(`)، ۱۴۰ جدول‌ساز در سورس (۱۰۴ `CREATE TABLE` یکتا-ظاهر)، ۱۴۷ تست بک‌اند، ۱۲۷ تست واحد فرانت، ۲۴ فایل E2E (۱۰۱ تعریف `test()` + موارد تولیدشده در حلقه)، PWA، ویرایشگر بصری، کیف‌پول دوطرفه، باشگاه/لیگ، چت SSE، پنل والد، مپ واقعی ایران.
- **چه واقعاً کار می‌کند (تأییدشده در همین نشست):** باتری کامل امروز — بک‌اند **147/147**، vitest **127/127**، `tsc` **۰ خطا**، `next build` **موفق (۴۹ صفحه)**، Playwright **116 گذشته / 5 skip / 0 شکست**. مسیرهای OTP HttpOnly، رزرو+کیف‌پول+دفتر کل دوطرفه، باشگاه، چت، پشتیبانی، ادمین، ویرایشگر، مپ — همگی پوشش تست واقعی دارند.
- **چه فقط ظاهراً کار می‌کند / ناقص است:**
  ۱) **سرویس‌های خارجی هیچ‌کدام متصل نیستند** (SMS/درگاه/ClamAV/Skyroom همگی `enabled:false` و fail-closed با 503 صریح — تست‌شده)؛ در Production بدون کلید مالک، **ورود OTP اصلاً کار نمی‌کند**.
  ۲) **ادعای Ledger دربارهٔ بخش‌های خانه قدیمی است:** بنرهای خانه و اسلایدر نظرات در `rollback(n26)` حذف و در `restore(n27)` بازگردانی نشدند (فایل‌های `HomeBanners.jsx` و `TestimonialsSlider.jsx` موجود نیستند؛ ۵ تست مربوط `test.skip` شده) — در حالی که ردیف‌های B-A8/B-S4 Ledger همچنان «DONE (تست‌شده)» ثبت‌اند.
  ۳) **درآمد→برداشت استاد (B-S13) PARTIAL** و **درگاه (B-X6) BLOCKED-EXTERNAL** — صادقانه ثبت شده، DONE صوری نشده.
  ۴) **استقرار Production انجام نشده**؛ Staging از سندباکس غیرممکن است (شبکهٔ render.com exit 35)؛ وضعیت زندهٔ Demo **امروز تأیید نشده**.
- **مغایرت‌های کلیدی گزارش‌های قبلی با واقعیت:** (الف) Ledger بعد از n26/n27 به‌روز نشده؛ (ب) شمارش‌های ماتریس S8 (۳۰۲ API / ۵۵ صفحه / ۱۰۲ جدول) با شمارش امروز (۲۱۹ / ۵۶ / ۱۰۴) اختلاف روش دارد؛ (ج) گزارش n28 فقط روی برانچ backup است و در HEAD نیست؛ (د) **سند اصلی «۲۰ آبان ۱۴۰۵» هرگز به مخزن ارائه نشد** و تطبیق واژه‌به‌واژه هرگز انجام نشده (به‌اعتراف خود FINAL-REPORT-N21)؛ (هـ) مأموریت m31 هیچ ردّی در کل تاریخچه ندارد.
- **جمع صادقانه:** کد داخلی محصول تقریباً کامل و پوشش‌تست‌شده است؛ آنچه مانع عرضه است بیشتر **اتصال سرویس‌های واقعی + اقدامات مالک (دامنه/TLS/کلیدها/بودجه) + deploy** است نه نبود قابلیت. عدد کمّی در §۲۰.

---

## ۲. قواعد غیرقابل مذاکره (مبناهای این ممیزی و پروژه)

| # | قاعده | وضعیت رعایت در این مأموریت |
|---|---|---|
| ۱ | فقط بررسی؛ هیچ تغییری در کد/باگ/قابلیت/Migration/داده/فایل/سرویس/Git | ✅ رعایت شد — تنها فایل ایجادشده همین گزارش است |
| ۲ | هیچ Commit/Push/Deploy جدیدی نشود | ✅ رعایت شد (وضعیت `git status` خالی بود؛ deploy ممنوع بود و انجام نشد) |
| ۳ | تغییر در Demo/Staging/Production ممنوع | ✅ رعایت شد (سندباکس اصلاً دسترسی شبکه به Render ندارد) |
| ۴ | ایجاد/فعال‌سازی سرویس خارجی/پولی ممنوع؛ فقط بررسی وضعیت بدون افشای Secret | ✅ رعایت شد (هیچ Secretی خوانده/نوشته نشد) |
| ۵ | ادعای بدون مدرک = «تأیید نشده»؛ خلأ با فرضیه پر نشود | ✅ رعایت شد (§۲۲ صراحتاً خلأها را فهرست می‌کند) |
| ۶ | گزارش تبلیغاتی/خوش‌بینانه/تکراری ممنوع؛ ناقص‌ها باید صریح | ✅ هدف اصلی همین سند است |
| ۷ | **Deploy کل پروژه فقط پس از تأیید صریح مالک** (استاندارد دائمی) | ✅ M33 هم deploy نشد؛ در انتظار تأیید |
| ۸ | قواعد مصوب قبلی: فونت خودمیزبان، بدون تست موبایلی/شبکه‌ای در CI، بدون رفرش خودکار، هر تغییر سورس با build+restart، `git add` مسیرمشخص، commit فارسی `mNN:` + push همان نشست، پرومودال قبل از goto، بدون retry بی‌دلیل | ✅ در مأموریت‌های قبلی رعایت شده؛ در این مأموریت نقضی رخ نداد |
| ۹ | بین «کد هست / تست شده / Staging / Production» تفاوت صریح باشد | ✅ در همهٔ جدول‌های این سند رعایت شده |

---

## ۳. تاریخچهٔ Git و تغییرات مهم

### ۳.۱ وضعیت کلان مخزن (شواهد امروز)

| سنجه | مقدار | شاهد |
|---|---|---|
| ریشه‌های HEAD | فقط `f19f5e1` | `git rev-list HEAD --max-parents=0` |
| **Shallow clone** | `.git/shallow` = `f19f5e1` | فایل `.git/shallow` (تاریخ قطع: ۲۰۲۶-۱۲-۰۶ ۰۸:۲۱) |
| کامیت‌های HEAD | ۸۱ | `git rev-list --count HEAD` |
| کامیت‌های فقط روی HEAD (از fca98b6) | ۴۸ | `git log fca98b6..HEAD --oneline \| wc -l` |
| همهٔ refها | ۱۰۷ کامیت | `git rev-list --all --count` |
| کامیت‌های v1.0→v1.4 (۱۹–۲۵ اکتبر) | **در HEAD نیستند**؛ `c935097` ancestor نیست | `git merge-base --is-ancestor c935097 HEAD` → NO؛ فقط روی `origin/arena/{c1a746f9,d83ad3cc,fd828c54}-nimkat` |
| شاخه‌ها | محلی: `main` (=f19f5e1)، ۲ برانچ backup؛ ریموت: ۵ برانچ arena | `git branch -a` |
| تگ‌ها | ۱۹ تگ `v1.0.0`…`v1.9.7`؛ **v1.9.8/v1.9.9/v1.10.0-rc.1 بدون تگ** | `git tag` |
| وضعیت درخت | تمیز (بدون تغییر staged/unstaged) | `git status --short` → خالی |
| نسخهٔ package | frontend/backend هر دو `1.10.0-rc.1` | خوانش `package.json` |

**ساختار سه‌لایهٔ تاریخچه (مهم‌ترین یافتهٔ بخش تاریخچه):**

1. **لایهٔ اول (۱۹–۲۵ اکتبر، زیر برش shallow):** `f575c1e` (Create readme) → `894a63d` (landing RTL) → `0da3224` (پلتفرم کامل + Express/SQLite) → `55e5bba` (Merge PR#1) → نسخه‌های v1.1.0-rc.1…v1.4.0 → `f19f5e1` (Merge PR#2). **این ۲۴ کامیت در HEAD قابل‌ردیابی نیستند** و فقط از برانچ‌های قدیمی ریموت خوانا هستند.
2. **لایهٔ دوم (۲۵ اکتبر–۷ نوامبر، «دورهٔ S7»):** از `f19f5e1` شاخهٔ `4f156d38` → v1.5.0 تا v1.9.9 (۳۰ کامیت + ۴ Merge) → `850e95f`. **در ۶ دسامبر با `fca98b6` داخل HEAD ادغام شد** (پیام: «recover S7-era development»؛ ۲۶۶ فایل، ‎+47,436/−3,393‎).
3. **لایهٔ سوم (۶–۸ دسامبر، S8 تا m33):** ۴۸ کامیت از `fca98b6` تا `3b7b040`.

**شکاف فعالیت:** ۷ نوامبر تا ۶ دسامبر — هیچ کامیتی در هیچ ref ثبت نشده (بین `850e95f` و `b965777`). **اسناد نشست S7 هرگز commit نشد و از دست رفت** (به‌اعتراف `docs/session-s8-evidence/SESSION-RECOVERY.md` §۱: شناسه‌های `OBS-17`، `OBS-5`، `CF-B14` و «۱۳ مورد سازنده» فقط در اسناد گمشده بوده‌اند).

### ۳.۲ جدول تغییرات مهم (دورهٔ اول — فقط روی برانچ‌های قدیمی؛ در HEAD نیست)

| SHA | تاریخ | تغییر | نتیجه/وضعیت | شاهد |
|---|---|---|---|---|
| `f575c1e` | 10-19 | Create readme | نقطهٔ شروع مخزن | `git log origin/arena/c1a746f9-nimkat` |
| `894a63d` | 10-19 | landing RTL با React+Vite + CI + deploy docs | DONE (تاریخی) | همان |
| `0da3224` | ~10-20 | پلتفرم کامل طبق PDFها: auth OTP، استاد/کلاس/پنل‌ها/نیم‌چت/کلاب + Express/SQLite با seed | DONE (تاریخی) | همان |
| `c02a55f` | ~10-20 | ویرایشگر زندهٔ سطح ۳ (Elementor-class) | DONE (تاریخی) | همان |
| `4186b00` | ~10-21 | حذف Bearer توکن مرورگر → نشست‌های HttpOnly قابل‌ابطال | DONE (تاریخی) | همان |
| `55e5bba` | 10-21 | Merge PR#1 (`d83ad3cc`) | ادغام | همان |
| `e7ddd79`/`99c6d69`/`91cdf30` | 10-24/25 | انتشار Next App Router + ۱۴ ماژول + بازیابی کامل محصول (v1.3.0) | DONE (تاریخی) | همان |
| `1bf0707`/`7c871e7`/`c935097` | 10-25 | بازگردانی دقیق UI پی‌دی‌افی Header/Footer/Panels/Home + Release v1.4.0 | DONE (تاریخی) | همان |
| `f19f5e1` | 10-25 | Merge PR#2 → شروع line اصلی `main` | **ریشهٔ shallow HEAD** | `cat-file -p f19f5e1` (دو parent: `55e5bba`+`c935097`) |

### ۳.۳ جدول تغییرات مهم (دورهٔ دوم — v1.5.0…v1.9.9، ادغام‌شده در HEAD با `fca98b6`)

| SHA | تاریخ | تغییر | وضعیت | شاهد |
|---|---|---|---|---|
| `2a30850` | 10-25 | هم‌ترازی UI استاد/کلاس/چت/کلاب با مرجع (v1.5.0) | DONE | `git log` |
| `b8151e1`/`5eafaa0` | 10-26 | Release v1.6.0: UI/UX، موشن، تقویم جلالی، امنیت | DONE | همان |
| `6a48335`/`b78f707` | 10-27 | Release v1.7.0: کیف پول، رزرو، جستجوی زنده، E2E Chromium 153 | DONE | همان |
| `0866fbc` | 10-27 | Release v1.8.0: Design System و Motion | DONE | همان |
| `7a05370` | 10-28 | Release v1.9.0: بلاگ خانه، مودال پرومو، کیف پول auth-only، جستجوی فوری | DONE | همان |
| `dc539b1`…`a78ebec` | 10-28→10-31 | رشتهٔ Render (پورت/proxy/origins)، embedded backend (`90bb830`)، preloader، چت reply/moderation، بازطراحی بلاگ/استاد، responsive کامل v1.9.8/1.9.9 | DONE | همان |
| `4e4d433`/`c5df58d`/`b9791a7` | 11-07 | PWA: تشخیص قطعی واقعی از خطای سرور + تست SW در runtime واقعی | DONE | همان |
| `5bad7aa`/`4853386`/`850e95f` | 11-07 | اسناد ارائه/میزگرد کارفرما (`audit-reports/`) | DONE | همان |

### ۳.۴ جدول تغییرات مهم (دورهٔ سوم — ۶ تا ۸ دسامبر، ۴۸ کامیت در HEAD)

| SHA | تاریخ | تغییر | نتیجه/وضعیت | شاهد |
|---|---|---|---|---|
| `fca98b6` | 12-06 08:35 | **Merge** شاخهٔ توسعهٔ S7 (v1.5–v1.9.9) | DONE — بازیابی ۲۶۶ فایل | `git log --merges` |
| `b965777` | 12-06 08:49 | S8 Batch1: سکشن ویدیوی معرفی (placeholder بدون متن) + بلاک ویرایشگر | DONE — تست PASS | `docs/session-s8-evidence/` |
| `a580397` | 12-06 08:51 | بازسازی اسناد پیگیری از صفر (ماتریس، staging، evidence) | DONE | همان |
| `a53b821`/`adb20ca` | 12-06 09:01 | S8 Batch2: تکمیل CF-B14 (جستجوی بلاک، انتخابگر رسانه، کنترل‌های استایل، Delete، تنظیمات صفحه) | DONE — رجیستری تست | همان |
| `687a3a5`/`6886dec` | 12-06 09:09 | S8 Batch3: شش‌گانهٔ بلاک (video/accordion/gallery/cta-media/contact-form) + a11y | DONE | همان |
| `53fdc4c`/`1cdf6ae`/`518f173` | 12-06 10:19→11:13 | Pass 2–4 ممیزی UX واقعی ۵۵ مسیر؛ رفع کرش reports، سرریز @320، a11y، sitemap؛ رجیستری ۲۰ شناسه (۱۷ اصلاح/۲ پذیرفته/۱ PENDING) | DONE — ران مرجع 57/57 | `docs/ux-review/S8-UX-REGISTER.md` |
| `d64dda9` | 12-06 11:37 | **Release Candidate `v1.10.0-rc.1`** (بستهٔ RC + تست نصب از صفر + backup/restore) | DONE — Tag/Deploy موکول به مالک | `releases/` + `docs/` |
| `fccf0f4` | 12-06 11:52 | S8-UX-020: پراکسی Origin/XFF واقعی پشت proxy | DONE — تست منفی | `proxy-ip-trust.test.js` |
| `56ac3d8` | 12-06 14:52 | تقویت امنیتی: limiter روی `req.ip` + coercion عددی `TRUST_PROXY` | DONE — 3/3 | همان |
| `9dba57b`/`ae07ef1`/`685e694` | 12-06 15:11→17:51 | کیت staging Render (create-only، پین `56ac3d8`) + وصله‌های F1..F4 | DONE به‌صورت artifact؛ **اجرای staging متوقف** (شبکه exit 35، بدون RENDER_API_KEY، کانکتور unsupported) | `SESSION-RECOVERY` سطرهای ۹/۱۱ |
| `db3d66b` | 12-07 06:53 | **D1** (الحاقیهٔ پروفایل استاد): ۵ فیلد راهنما + GET/PUT رمزنگاری‌شده + UI | DONE — 4/4 + E2E 2/2 | Ledger D1 |
| `9cce5b6`/`24e8513` | 12-07 07:24→08:18 | B-A1 (هدر/هیرو) و B-A2 (موشن) ممیزی هفت‌معیاری → DONE | DONE | `zz-ba1/ba2` specs |
| `fbfff57` | 12-07 09:06 | B-A3..A8: دکمه/کارت/سلسله‌مراتب/مدال+ماسکات/آیکون/خانهٔ کامل (بنر، مپ، اسلایدر نظرات) | DONE در آن زمان — **بعداً بخشی در n26 حذف شد (§۱۹)** | Ledger |
| `a3f8312` | 12-07 09:42 | B-S1..S14: رزرو سه‌نوع، چت، لیگ، لغو/بازپرداخت، ISO کشور، BottomNav، منابع fail-closed | DONE (به‌جز B-S13=PARTIAL) | Ledger |
| `d65c9e0` | 12-07 10:04 | B-X1..X14: پنل ادمین صادق، کلاس آنلاین، نظرسنجی، اعلان‌ها، fail-closed درگاه | DONE (به‌جز B-X6=BLOCKED) | Ledger |
| `53d7b18` | 12-07 10:12 | B-S4: پیشنهاد استادان از دادهٔ واقعی | DONE در آن زمان — **بخش UI در n26 حذف شد** | Ledger |
| `e85a02f`/`36f7ebc`/`af8fb31`/`61903d6` | 12-07 10:14→10:19 | حذف وابستگی بلااستفاده، RELEASE-CANDIDATE، **گزارش نهایی N21 (سه‌وضعیتی)**، سطر ۲۱ | DONE | `docs/aban-1405/FINAL-REPORT-N21.md` |
| `eff4be1`→`33aef32` | 12-07 11:29→12:19 | **n21-23**: WebP، حذف ۳ dep، GET dedup، فونت Cache-Control، هدرهای امنیتی، تست `security-headers`؛ گزارش FINAL-DEBUG-AUDIT | DONE — 344 تست سبز db26 | کامیت‌ها + `docs/aban-1405/FINAL-DEBUG-AUDIT.md` |
| `9f5be73`/`c374478` | 12-07 13:09→13:18 | **n24 استرس**: خطاهای فارسی SQLITE_BUSY/JSON، گزارش ۷بخشی (soak 127,039 req صفر خطا، ۱۴ بردار امنیتی) | **PASSED WITH RESTRICTIONS** | `FINAL-STRESS-AND-CHAOS-AUDIT.md` |
| `27cf194`→`a44b986` | 12-07 15:48→16:31 | **n25 release**: مستندات تحویل ۷گانه، export-ignore، **pin `next@16.4.2`** (16.5.1 رگرسیون داد)، ZIP 1.0.0 + نصب مستقل 101/101، گزارش نهایی | **READY WITH OWNER ACTIONS** | `docs/production/FINAL-RELEASE-REPORT.md` |
| `1f8b025` | 12-07 18:26 | **n26 rollback**: بازگردانی خانه به وضعیت RC (حذف بنر/مپ/اسلایدر/پیشنهادها/ماسکات)؛ ۷ تست skip | DONE — **بازگردانی عمدی تصمیم مالک** | پیام کامیت + `zz-ba3a8-home.spec.ts` (۵ skip باقی) |
| `a4c7a95` | 12-07 19:26 | **n27 restore**: بازگردانی مپ تعاملی (رفع جابه‌جایی lat/lon)، ماسکات شناور، TeachersMapSection؛ رفع باگ تاریخخی مپ؛ B-A8/2+7 un-skip | DONE — PW 99+5skip؛ **بنر و اسلایدر بازنگشتند** | `OWNER-VISUAL-APPROVAL.md` |
| `4add228` | 12-07 | **n28 audit**: 59/59 بازدید مسیر ×۳ ویوپورت، چک‌لیست ۳۱موردی، backend 139/139، اعتراف صادقانه به PARTIAL (AI streaming، SELECT*، CSP، دارایی‌های ماسکت قدیمی) | ⚠️ **فقط روی برانچ `backup/pre-33aef32-restore-m28`؛ در HEAD نیست؛ `FINAL-DEEP-DEBUG-REPORT.md` در درخت کاری موجود نیست** | `git merge-base --is-ancestor 4add228 HEAD` → NO |
| `651c864` | 12-07 20:37 | **n29**: جابه‌جایی مپ به وسط خانه (موقعیت ۵۴٪) طبق حافظهٔ مالک | DONE | کامیت |
| `f94f75f`→`ff743db` | 12-07→12-08 | **m30**: مپ واقعی ۳۱ استان از Natural Earth (blob پین‌شده، Public Domain) + رکورد منبع داده | DONE — تست a11y/تعامل | `docs/*GEO-DATA*` + `frontend/tools/build-iran-geo.mjs` |
| `f28e17e`/`9f5d456` | 12-08 16:18 | **m32 مأموریت نهایی**: تقویم رزرو جلالی، جستجوی نرمال‌شدهٔ فقط‌استاد، پرداخت دقیق صندلی، ترتیب ناوبری پنل، سکشن «چرا نیمکت؟» + تست‌های F/1..F/7 | DONE — سوئیت سبز | کامیت‌ها |
| `3b7b040` | 12-08 22:52 | **m33 کارایی**: gzip+304 در پراکسی، fallback فونت metric-matched + preload وزن‌ها (CLS→0)، هارنس لابراتواری، بودجه‌ها | DONE — بدون deploy (در انتظار تأیید مالک) | جزئیات §۱۸ |

**چرخهٔ تغییر/بازگشت (شواهد مدیریت وضعیت):** `1f8b025` (بازگردانی خانه به RC) ← بازگردانی تجربه در `a4c7a95`؛ دو برانچ backup: `backup/pre-a4c7a95-restore` → `33aef32` (n23) و `backup/pre-33aef32-restore-m28` → `4add228` (n28). **m31:** `git log --all | grep m31` و `grep -r M31 docs/` → **هیچ ردّی** — شمارهٔ مأموریت ۳۱ در هیچ کامیت/سندی وجود ندارد (گم‌شده/لغوشده — تأیید نشده کدام).

---

## ۴. جدول همهٔ مأموریت‌ها (هدف / پیاده‌سازی / تست / مستند / ناقص / مغایرت)

| مأموریت | هدف | پیاده‌سازی | تست | مستند | ناقص/مغایرت با هدف |
|---|---|---|---|---|---|
| دورهٔ v1.0–v1.4 (۲۴ کامیت) | ساخت پلتفرم از صفر طبق PDFها | ✅ | ✅ (E2E اعلام‌شده در releaseها) | ✅ (release docs) | ❗ در HEAD غیرقابل‌ردیابی (shallow)؛ اسناد نشست‌های آن دوره موجود نیست |
| دورهٔ v1.5–v1.9.9 (۳۰ کامیت) | ارتقای UI/UX، PWA، Render، چت | ✅ | ✅ (اعلام‌شده v1.7 E2E) | ✅ `audit-reports/` | ❗ اسناد نشست S7 گمشده؛ شکاف ۳۰ روزه |
| S8: Batch1–3 | ویدیوی معرفی، تکمیل CF-B14، شش‌گانهٔ بلاک | ✅ `b965777`,`a53b821`,`687a3a5` | ✅ رجیستری/چرخهٔ کامل | ✅ evidence reports | CF-B14 با تعریف بازسازی‌شده انجام شد (تعریف اصلی گمشده) |
| S8: Pass1–4 UX | ممیزی ۵۵–۶۰ مسیر واقعی | ✅ `53fdc4c`,`1cdf6ae` | ✅ 57/57 مرجع | ✅ S8-UX-REGISTER | ❗ `OBS-17`/`OBS-5` همچنان PENDING DEFINITION (تعریف گمشده) |
| S8: Staging | استقرار staging روی Render | ⚠️ کیت آماده (`9dba57b`) | — | ✅ STAGING-DEPLOY-PLAN | ❌ **اجرا نشد**: شبکه exit 35 + بدون API key — غیرممکن از سندباکس |
| Ledger 41 ردیفی (سند ۲۰ آبان) | بستن همهٔ الزامات مالک | ✅ گروه B-A/B-S/B-X/D1 | ✅ ران‌های مرجع db11..db22 | ✅ Ledger + N21 | ❗ **سند اصلی هرگز ارائه نشد** (تطبیق واژه‌به‌واژه نشد)؛ B-A8/B-S4 بعداً توسط n26 بخشی حذف شد و Ledger به‌روز نشد |
| n21–23 (دیباگ نهایی) | WebP، depها، هدرها، دیباگ UI | ✅ ۶ بچه | ✅ 344 سبز db26 | ✅ FINAL-DEBUG-AUDIT | — |
| n24 (استرس/هازو) | بار، امنیت، ACID/kill-9 | ✅ | ✅ soak 127k/صفر خطا | ✅ FINAL-STRESS | PASSED WITH RESTRICTIONS (محدودیت gVisor برای CPU) |
| n25 (release) | ZIP، نصب، pin next | ✅ | ✅ نصب مستقل 101/101 | ✅ ۷ سند production | REM-1/2/3/5 باز ماندند (تصمیم صریح) |
| n26 (rollback خانه) | بازگردانی طراحی مصوب RC | ✅ | ✅ 94+7skip | ✅ پیام کامیت | ⚠️ بنر/اسلایدر/پیشنهادها حذف شدند؛ **Ledger به‌روز نشد** |
| n27 (restore تجربه) | مپ + ماسکات + انتخاب استاد | ✅ | ✅ 99+5skip | ✅ OWNER-VISUAL-APPROVAL | ⚠️ بنر/اسلایدر بازنگشتند (تصمیم مالک) |
| n28 (audit نهایی) | چک‌لیست ۳۱موردی + 59/59 | ⚠️ فقط docs | ✅ 139/139 اعلام‌شده | ⚠️ **گزارش در HEAD نیست** | ❗ یافته‌ها (SELECT*، CSP، ماسکت قدیمی) اصلاح نشدند |
| n29 / m30 | جایگزینی مپ + مپ واقعی ۳۱ استان | ✅ | ✅ تست‌های مپ | ✅ GEO-DATA-SOURCE | — |
| m31 | — | ❌ | ❌ | ❌ | **هیچ ردّی در تاریخچه نیست** |
| m32 (مأموریت نهایی) | ۵ قابلیت F/1..F/7 | ✅ | ✅ | ✅ | — |
| m33 (کارایی) | LCP/CLS/bundle/API | ✅ | ✅ (هارنس+بودجه) | ✅ در همین سند §۱۸ | ⚠️ deploy نشد؛ LCP خانه قابل‌استناد نیست |

---

> **طبقه‌بندی ۹گانه:** `DONE & VERIFIED` (کد+تست+مدرک) · `DONE, NOT VERIFIED` (کد هست، تست/مدرک ناکافی) · `PARTIAL` · `MOCK` · `UI ONLY` · `DISABLED` (پیش‌فرض خاموش/فلگ) · `BLOCKED` (وابسته به بیرون) · `NOT IMPLEMENTED` · `UNKNOWN` (مدرک نداریم).
> نکته: «موک» در این پروژه عمداً تقریباً غایب است — قاعدهٔ پروژه «بدون شبیه‌سازی ظاهری سرویس خارجی» بوده و fail-closed بودن با تست اثبات شده (شواهد §۱۶).

---

## ۵. حوزهٔ ۱ — Auth (ورود/ثبت‌نام/نشست/امنیت)

| قابلیت | طبقه‌بندی | شواهد |
|---|---|---|
| OTP ورود + نشست HttpOnly + refresh/CSRF | **DONE & VERIFIED** | `backend/tests/auth.test.js` (در 147/147 امروز)؛ `docs/technical/AUTH-SESSIONS.md`؛ کوکی Partitioned/Secure طبق `RELEASE-CANDIDATE.md` |
| ارسال SMS واقعی (Kavenegar) | **BLOCKED** | Adapter در `settings/providers.js`؛ `sms.enabled:false` پیش‌فرض (`settings/store.js:6`)؛ بدون کلید در production → 503 «سرویس پیامک فعال نیست»؛ devCode فقط خارج از production (`server.js` NODE_ENV gate) |
| Rate-limit OTP (۳/۱۵دقیقه per شماره، ۳۰ per IP) | DONE & VERIFIED | `EXTERNAL-SERVICES-SETUP.md §۱` + تست‌های auth |
| Origin/پراکسی امن (TRUST_PROXY، XFF) | DONE & VERIFIED | `proxy-ip-trust.test.js` 3/3 + E2E `zz-proxy-security` (`56ac3d8`,`fccf0f4`) |
| devCode در production | **DISABLED (طراحی)** | گیت `NODE_ENV`؛ GO-LIVE-CHECKLIST: بدون `NODE_ENV=production` خطر فعال‌ماندن |

**جمع: DONE (کد و تست) — اتصال واقعی SMS = BLOCKED-EXTERNAL.**

## ۶. حوزهٔ ۲ — دانش‌آموز (پنل، پروفایل، فایل، گزارش، خانواده)

| قابلیت | طبقه‌بندی | شواهد |
|---|---|---|
| پنل شاگرد: داشبورد/پروفایل/اعلان‌ها/آزمون/گزارش | DONE & VERIFIED | مسیرهای `frontend/src/app/(student)/panel/*`؛ تست‌های `zz-next-modules`، `final-qa-gate`؛ نمایش بدون دادهٔ غایب جعلی (OPERATIONS-STATUS) |
| تکمیل پروفایل + پاداش یکباره | DONE & VERIFIED | `buildProfileCompletion` در `panel/index.js` (FINAL-CHANGELOG v1.3.0 §۳) |
| فایل‌های من (`/panel/files`) | DONE & VERIFIED | `GET /api/materials/mine` (`education/materials.js`) |
| گزارش تحصیلی ۸شاخصه | DONE & VERIFIED | `AcademicReport.jsx` + تست‌های B-X9/`final-qa-gate` |
| پنل والد + فایل خصوصی با اسکن اجباری | **DONE & VERIFIED (fail-closed)** | `Family.jsx`؛ ClamAV خاموش → 503 صریح (B-S14) |
| BottomNav موبایل نقش‌محور | DONE & VERIFIED | B-S3/`zz-bs-group` |

**جمع: DONE & VERIFIED.**

## ۷. حوزهٔ ۳ — استاد (پروفایل، تقویم، درآمد، منابع)

| قابلیت | طبقه‌بندی | شواهد |
|---|---|---|
| ثبت‌نام/پروفایل استاد + الحاقیهٔ D1 (۵ فیلد راهنما) | DONE & VERIFIED | `teacher-teaching-details.test.js` 4/4 + E2E 2/2 (`db3d66b`) |
| تقویم کاری متصل به رزرو | DONE & VERIFIED | B-S7: رزرو confirmed در `/api/schedule/mine` ظاهر/حذف می‌شود؛ تداخل‌سنجی واقعی 4xx |
| درآمد/تسویه/برداشت | **PARTIAL** | ساختار دفتر (idempotency، قفل version، IBAN رمزنگاری‌شده، ژورنال دوطرفه) تست‌شده؛ **گردش کامل درآمد→برداشت بدون جلسات واقعی ممکن نیست** (B-S13 — Ledger صادقانه PARTIAL ثبت کرده) |
| آپلود منابع آموزشی | DONE & VERIFIED (fail-closed) | B-S14: 503 بدون اسکنر؛ 503 با ClamAV غیرفعال؛ 422 EICAR |
| نمایش عمومی تقویم استاد | DONE & VERIFIED | تقویم عمومی مدرس (OPERATIONS-STATUS) |

**جمع: DONE به‌جز درآمد/برداشت = PARTIAL (بدون ادعای DONE صوری).**

## ۸. حوزهٔ ۴ — رزرو / پرداخت / کیف‌پول

| قابلیت | طبقه‌بندی | شواهد |
|---|---|---|
| رزرو سه‌نوع (کیف/دوستانه/مدرس) + نگه‌داشت ۱۵دقیقه + صندلی یکتا | DONE & VERIFIED | `booking-wallet-search-ux.test.js` + `zz-bs-group` B-S10؛ «کل رزرو» پرداخت می‌شود (split پیاده‌نشده — `INTEGRATIONS-PAYMENTS-CHAT.md` صریح) |
| کیف‌پول + دفتر کل دوطرفه + Idempotency | DONE & VERIFIED | `06_WALLET_PAYMENTS.md` + تست‌های B-X؛ integer ریال، append-only |
| درگاه زرین‌پال (adapter/callback/verify) | **BLOCKED-EXTERNAL** (بخش داخلی DONE) | `payment.enabled:false` (`store.js:10`)؛ fail-closed 503 تست‌شده (`zzz-bx-gateway-failclosed`)؛ B-X6 |
| لغو/بازپرداخت تا اعتبار کیف + تأیید ادمین | DONE & VERIFIED | گردش کامل round-trip در `zz-bs-group` B-S10/1 |
| گروه دوستانه (۲–۵ نفر، امانت، انقضا) | **DONE & VERIFIED + DISABLED پیش‌فرض** | `friendly.enabled:false` (`store.js:9`)؛ worker ۶۰ثانیه‌ای `server.js:54`؛ **دعوت پیامکی ندارد** (COMMERCE-STATUS صریح) |
| تطبیق/استرداد/تسویهٔ خودکار | **NOT IMPLEMENTED** | INTEGRATIONS: «Automatic provider reconciliation, stalled intent recovery, refunds, cancellation policy and settlements remain pending» |
| پرداخت تقسیمی (سهم هر نفر) | NOT IMPLEMENTED | همان سند: «Split payments are not implemented» |

**جمع: هستهٔ مالی DONE & VERIFIED؛ درگاه BLOCKED؛ لایهٔ تسویه/استرداد خودکار NOT IMPLEMENTED.**

## ۹. حوزهٔ ۵ — کلاس (حضوری/آنلاین/منابع/حضور)

| قابلیت | طبقه‌بندی | شواهد |
|---|---|---|
| کلاس/جزئیات/جستجو با فیلترهای واقعی | DONE & VERIFIED | `ClassesSearch` + curriculum.js (FINAL-CHANGELOG §۲)؛ پاسخ واقعی DB در B-A1 |
| اتاق کلاس آنلاین (Skyroom) | **BLOCKED-EXTERNAL + DISABLED پیش‌فرض** | `classroom.enabled:false` (`store.js:12`)؛ اعتبارسنجی سخت https+دامنه؛ پنجرهٔ ورود ۱۵دقیقه‌ای 409 تست‌شده (B-X2)؛ **اتصال واقعی = نیازمند حساب مالک** |
| وب‌هوک حضور امضاشده + گزارش حضور | DONE (contract) & VERIFIED | OPERATIONS-STATUS؛ webhook bridge قرارداد نیمکت است نه claim سرویس |
| اسکن فایل (ClamAV) | DONE (fail-closed) & VERIFIED | B-S14 + `MATERIALS-CLAMAV-OPERATIONS.md` |
| نظرسنجی پس از کلاس + تأیید حضور ادمین | DONE & VERIFIED | B-X3 گردش کامل |
| پیشنهاد تغییر زمان + رأی‌گیری | DONE & VERIFIED | `schedule_proposals` + `zz-operations` |

**جمع: DONE & VERIFIED به‌جز اتصال کلاس آنلاین = BLOCKED.**

## ۱۰. حوزهٔ ۶ — Club / League

| قابلیت | طبقه‌بندی | شواهد |
|---|---|---|
| ۵ سطح، مأموریت، مدال، جوایز، چرخ شانس، کاتالوگ | DONE & VERIFIED | `club/engine.js` (۱۹ جدول)؛ `zz-club-audit`؛ B-X10..X14 |
| لیگ هفتگی/ماهانه | **DONE & VERIFIED + DISABLED پیش‌فرض** | `leaderboardEnabled:false` (`defaults.js:60`)؛ فعال‌سازی opt-in کاربر + قفل version ادمین تست‌شده (B-S9) |
| چرخ شانس | DISABLED پیش‌فرض (طراحی) | `spinEnabled:false` |
| شهادت/امتیازدهی دانش‌آموز | DONE & VERIFIED | `studentLikes:3` در defaults + پوشش‌های موجود |
| دریافت/مصرف سکه + فروشگاه | DONE & VERIFIED + DISABLED پیش‌فرض | `shop.enabled:false` (`store.js:8`)؛ checkout واقعی با رد سفارش بی‌پول (B-X11) |
| کد معرف (۵٪ سه جلسهٔ اول، پنجرهٔ ۲۴ساعته) | DONE & VERIFIED | B-S8 |

**جمع: DONE & VERIFIED؛ خاموش‌بودن‌ها تصمیم ثبت‌شدهٔ مالک است نه نقص.**

## ۱۱. حوزهٔ ۷ — نقشه / کشف / جستجو

| قابلیت | طبقه‌بندی | شواهد |
|---|---|---|
| نقشهٔ واقعی ۳۱ استان (Natural Earth) + انتخاب استاد استانی | DONE & VERIFIED | `m30` (`9a36d75`+`ff743db`)؛ رکورد منبع/لایسنس؛ تست‌های مپ |
| جستجوی زنده + پیشنهادها (`/api/search/suggestions`) | DONE & VERIFIED | `booking-wallet-search-ux` + B-A1 E2E |
| `/api/teachers/distribution` (حریم خصوصی: فقط شمار) | DONE & VERIFIED (API) | B-A8/2 — **مصرف‌کنندهٔ UI: TeachersMapSection ✓** |
| `/api/teachers/suggestions` (سه‌برتر+سه‌سفارشی) | **DONE, NOT VERIFIED (بدون مصرف‌کنندهٔ UI)** | API در `server.js:294` هست؛ `TopTeachersSection` در n26 حذف شد و برنگشت؛ تست B-S4/1 فقط قرارداد API را پوشش می‌دهد |
| `/api/testimonials` | **DONE, NOT VERIFIED (بدون مصرف‌کنندهٔ UI)** | `server.js:250` هست؛ `TestimonialsSlider.jsx` حذف شد؛ ۵ تستش skip |

**جمع: مپ/جستجو DONE & VERIFIED؛ دو API «کد هست بدون UI فعال» — نه MOCK، نه حذف‌شده.**

## ۱۲. حوزهٔ ۸ — ارتباطات (چت، پشتیبانی، اعلان، ایمیل، AI)

| قابلیت | طبقه‌بندی | شواهد |
|---|---|---|
| نیم‌چت (عضویت اجباری، جستجو، سراسرنما، گزارش، تعدیل/بن، پاسخ) | DONE & VERIFIED | `chat/moderation.js` + `contact-and-blocks.test.js` + B-S5/X8 |
| SSE زنده (بدون ذخیرهٔ credential در URL، بازبینی ۱۵ثانیه‌ای) | DONE & VERIFIED | پراکسی `text/event-stream` passthrough (`route.ts`، S8-UX-011)؛ **تک‌پروسه‌ای** — چند-replica نیازمند Redis (INTEGRATIONS صریح) |
| پشتیبانی (ویجت مهمان، صف، ارجاع، SLA) | DONE & VERIFIED | `support/*` + `blog-guest`؛ حضور انسانی صادقانه false |
| **دستیار AI** | **PARTIAL / DISABLED پیش‌فرض (motor=knowledge)** | `support/answer.js`: تطبیق کلیدواژه‌ای مقالات + اختیار Ollama (`OLLAMA_URL`، timeout 25s، fail-closed به پیام KB)؛ پیش‌فرض `engine:'knowledge'` (`settings/store.js:13`)؛ **Streaming پیاده‌نشده** (REM-1 باز)؛ ابر پولی وصل نیست |
| ایمیل/SMTP | **NOT IMPLEMENTED (طراحی)** | «هیچ کد SMTP در repo نیست» — `EXTERNAL-SERVICES-SETUP §۵`؛ اعلان‌ها درون‌برنامه‌ای |
| اعلان‌های نقش‌دار + خواندن | DONE & VERIFIED | B-X4 |
| پیامک دعوت دوستانه | NOT IMPLEMENTED | COMMERCE-STATUS: «اتصال SMS دعوت هنوز وجود ندارد» |

**جمع: چت/پشتیبانی/اعلان DONE؛ AI = KB-فقط + Ollama اختیاری (پیش‌فرض خاموش)؛ ایمیل غایب.**

## ۱۳. حوزهٔ ۹ — ادمین / ویرایشگر / محتوا

| قابلیت | طبقه‌بندی | شواهد |
|---|---|---|
| پنل ادمین (باشگاه/تدریس/درآمد/ویرایشگر/مدیریت چت/یکپارچه‌سازی) | DONE & VERIFIED | B-X1: readiness صادق (`productionReady:false`) + 403 نقش‌ها |
| `/api/admin/readiness` صادق | DONE & VERIFIED | N21 §F + B-X1/1 |
| ویرایشگر بصری (لایه‌ها، Flex/Grid، revision/409، تاریخچه، رسانه، CSS واکنش‌گرا) | DONE & VERIFIED | `EDITOR-STATUS.md` + `zz-editor-advanced` + CF-B14 |
| تنظیمات یکپارچه (Secretهای AES-256-GCM فقط‌نوشتنی، قفل version) | DONE & VERIFIED | `settings/store.js` + `INTEGRATIONS` + تست‌های رمزنگاری |
| داشبورد/مالی/گزارش‌های ادمین | DONE & VERIFIED | `zz-operations` + EarningsAdmin |
| دادهٔ seed نمونه (مدیر `09120000000`، کلاس‌های demo) | **UNKNOWN/ریسک عملیاتی** | `db.js:163`؛ GO-LIVE خواستار تغییر شمارهٔ مدیر؛ وجود دادهٔ catalog در seed هست (۳ INSERT اصلی در db.js) — حذف/نگهداری آن در تولید تصمیم مالک است |

**جمع: DONE & VERIFIED؛ فقط اقدامات GO-LIVE باز است.**

## ۱۴. کشف ماژول‌های جاافتاده / فراموش‌شده / یتیم

| مورد | وضعیت | شاهد |
|---|---|---|
| گزارش n28 (`FINAL-DEEP-DEBUG-REPORT.md`) | **یتیم** — فقط روی `backup/pre-33aef32-restore-m28` (`4add228`)؛ در HEAD/درخت کاری نیست | `find` + `merge-base --is-ancestor` → NO |
| سطرهای ۲۶–۲۸ `SESSION-RECOVERY` | در HEAD نیستند (فقط تا سطر ۲۵ + سطرهای پراکنده) | مقایسهٔ فایل |
| مأموریت m31 | **هیچ ردّی** در کل refها | `git log --all \| grep m31` خالی |
| `HomeBanners.jsx` / `TestimonialsSlider.jsx` | **حذف‌شده** (n26) و بازنگشتند | `ls frontend/src/components` |
| `/api/testimonials` و `/api/teachers/suggestions` | API بدون مصرف‌کنندهٔ UI | `server.js:250,294` + نبود import در Home |
| `DesktopNavigation` مگامنو | **حذف‌شده** (B-A7 — کد مرده پاک شد) | `navigation.jsx` |
| Ledger `PRE-EVIDENCE`/ردیف‌های قدیمی | Ledger **بعد از n26/n27 به‌روز نشده** | مقایسهٔ Ledger با Home.jsx |
| `releases/` قدیمی (۳۵۰ فایل v1.9.x) | از git archive حذف (`export-ignore`) | `96b9141` |
| دارایی‌های باینری ماسکت قدیمی | **مفقود** (n28 اعتراف) | پیام `4add228` — اصلاح نشده |
| ابزارهای دستی `frontend/tools/` (final-audit, page-audit, soak, load-test, slow-net, ui-fault) | موجودند ولی **در CI/اتوماسیون نیستند** (دستی) | `ls frontend/tools` |
| REM-3 «Orphan Ledger» (ژورنال بدون FK) | باز — بدون migration اصلاحی | `FINAL-RELEASE-REPORT §۷` |

---

## ۱۵. ممیزی فنی

### ۱۵.۱ Frontend

- **پشته:** Next 16.4.2 (pinned — 16.5.1 رگرسیون mobile-sheet داشت، `46ae459`)، React ^19.3.1، Tailwind، App Router. نسخهٔ package: `1.10.0-rc.1` (**بعد از rc bump نشد** — m32/m33 بدون bump).
- **شمارش‌های امروز (روش ثبت):** ۵۶ `page.tsx` (ماتریس S8: ۵۵ — یکی بعداً اضافه شد: `/teacher/profile` از D1)؛ فونت‌ها: ۸ وزن woff2 خودمیزبان در `frontend/public/fonts` (زیر ~۲۶۵KB، بودجهٔ تست سبز)؛ `tsc` ۰ خطا؛ build ✓ (۴۹ صفحه).
- **کیفیت:** سرریز RTL/overflow در ممیزی ۵۵مسیری S8 صفر اعلام شد (ابزار `page-audit.mjs` — **اجرای تاریخی، امروز تکرار نشد**؛ ولی E2E امروز سبز است).
- **بدهی‌ها:** `console.error` در سورس فرانت = **۰** (یعنی خطاهای سمت کلاینت به UI state تبدیل می‌شوند، لاگ متمرکز نداریم)؛ بدون bundle analyzer (تصمیم ثبت‌شدهٔ m33)؛ اندازهٔ chunk از `.next/static/chunks` سنجیده می‌شود.

### ۱۵.۲ Backend

- **پشته:** Express 5 + `better-sqlite3`، تک‌پروسه با `setInterval` (کامپیوس‌جابه‌جایی ۶۰ثانیه‌ای `server.js:54`، `unref`)؛ **بدون Redis/queue توزیع‌شده** (تصمیم/محدودیت ثبت‌شده).
- **شمارش:** ۲۱۹ مسیر `app.<method>(` (ماتریس S8: ۳۰۲ — احتمالاً روش شمارش متفاوت؛ **اختلاف روشی ثبت شد، عدد امروز با متد خودم**).
- **تست‌ها (اجرای امروز):** `npm test` → **147/147**؛ پوشش auth/wallet/booking/club/chat/support/security/proxy/stress/materials/backup/geo/onboarding/…
- **کیفیت داده:** `SELECT *` = **۱۶۷ مورد** در backend/src (یافتهٔ n28 — **اصلاح نشده**؛ بدهی ثبت‌شده).
- **TODO/FIXME/HACK در سورسٔ اصلی = ۰** (گرگ `grep` امروز) — پاک است.

### ۱۵.۳ پایگاه‌داده

- **۱۰۴ `CREATE TABLE`** (شمارش امروز؛ ماتریس S8: ۱۰۲ — دو جدول بعداً اضافه شده).
- **مدل Migration:** `CREATE TABLE IF NOT EXISTS` در `db.js` + ماژول‌ها + **۱۴ `ALTER TABLE`** در ۱۰ فایل — **بدون چارچوب نسخه‌بندی schema (بدون `PRAGMA user_version`/migration history)**. یعنی تکامل ساختار با IF NOT EXISTS + ALTERهای ad-hoc انجام می‌شود؛ ریسک: ALTERهای تکرارشونده باید idempotent باشند (تست‌های `transient-db-and-body-errors` و اجرای امروز روی DB تازه سبز بودند).
- **اجرای Migration روی DB خالی:** ✅ **تأییدشده** — RC: شش DB متوالی (db15..db22) هر بار ۱۰۴ جدول کامل؛ نصب از صفر 101/101؛ **باتری امروز (n25/m32/m33) هم روی DB تازهٔ یکبارمصرف سبز اجرا شد** (هر ران بک‌اند از fixture تازه می‌سازد).
- **Seed:** مدیر نمونه `09120000000` (`db.js:163`) + catalog demo — GO-LIVE خواستار جایگزینی شمارهٔ واقعی.
- **Backup:** `backend/scripts/backup.js` (رمزنگاری AES-256-GCM) + تست `backup.test.js`؛ RC: backup 1.4MB + restore integrity:ok ✅.

### ۱۵.۴ زیرساخت / استقرار

| لایه | وضعیت | شواهد |
|---|---|---|
| معماری استاندارد | nginx → Next (Node) → پراکسی `/api` → Express → SQLite | `docs/deploy.md` |
| **ناسازگاری پورت Next** | `deploy.md` می‌گوید `:5173` ولی `GO-LIVE-CHECKLIST.md` می‌گوید `/:3000` | هر دو فایل در repo — **مغایرت مستندات (بدهی §۱۷)** |
| Render (embedded) | `frontend/scripts/start-render.cjs` + `prepare-embedded-backend.cjs` → بک‌اند embedded روی 127.0.0.1:8000؛ پراکسی در حضور `RENDER_*` به `https://nimkat-backend.onrender.com` fallback می‌زند | `90bb830` + `route.ts:54-56` |
| Staging | **متوقف/غیرممکن از سندباکس** (exit 35، بدون RENDER_API_KEY/CLI، کانکتور render=unsupported) — کیت create-only آماده است | `SESSION-RECOVERY` سطرهای ۹/۱۱ |
| Demo/Production زنده | **تأیید نشده** — ادعاهای قبلی: Demo `nimkat-backend.onrender.com` وجود دارد و کدِ درحال‌اجرا == `56ac3d8` بوده؛ **امروز هیچ دسترسی شبکه‌ای برای راستی‌آزمایی نبود**؛ از آن زمان ۱۰ کامیت جدید (n26..m33) روی HEAD آمده که deploy نشده‌اند | سطر ۱۴ SESSION-RECOVERY + نبود دسترسی |
| CI | فقط `docs/ci.yml.example` — **GitHub Actions فعال نیست** | `ls docs/ci.yml*` |
| فایروال/TLS/دامنه/DNS/cron بکاپ روزانه | **همه unchecked در GO-LIVE** (اقدام مالک) | `GO-LIVE-CHECKLIST.md` سطرهای ۷–۷۵ |

---

## ۱۶. سرویس‌های خارجی (Adapter ≠ اتصال واقعی)

| سرویس | Adapter | اتصال واقعی | تست | پیش‌فرض | هزینه | وضعیت Production |
|---|---|---|---|---|---|---|
| **Kavenegar (SMS/OTP)** | ✅ واقعی (`settings/providers.js`) | ❌ بدون API key مالک | ✅ fail-closed 503 + rate-limit | `enabled:false` | **تأیید نشده** (نیازمند حساب؛ اطلاعاتی در repo نیست) | **الزامی برای ورود** — تا وصل نشود Production عملاً قابل‌استفاده نیست |
| **Zarinpal (درگاه)** | ✅ واقعی (request/verify + callback) | ❌ بدون merchantId | ✅ B1/B2 + fail-closed + idempotency | `enabled:false, sandbox:true` | تأیید نشده (قرارداد مالک) | **الزامی برای فروش** — B-X6 BLOCKED |
| **ClamAV (اسکن)** | ✅ واقعی (INSTREAM clamd) | ❌ clamd نصب/فعال نیست | ✅ دوحالته B-S14 (503/503/EICAR 422) | `enabled:false` | نصب رایگان سرور (دستور در docs) | برای آپلود جزوه الزامی |
| **Skyroom (کلاس آنلاین)** | ✅ واقعی + اعتبارسنجی سخت دامنه | ❌ بدون apiKey/domain | ✅ پنجرهٔ ورود/422/409 | `enabled:false` | تأیید نشده (حساب تجاری) | اختیاری — بدون آن دکمهٔ کلاس عملیاتی نیست |
| **Ollama (AI)** | ✅ واقعی (`OLLAMA_URL`، محلی) | ❌ مدل/سرویس نصب نیست | ✅ `ai-provider-faults.test.js` | `engine:'knowledge'` (بدون Ollama هم کار می‌کند) | رایگان/سخت‌افزار سرور | اختیاری |
| ایمیل SMTP | ❌ **وجود ندارد** | — | — | — | — | هیچ قابلیتی متوقف نمی‌شود (طراحی) |
| Redis / CDN / مانیتورینگ خارجی | ❌ وجود ندارند | — | — | — | — | قبل از چند-replica الزامی می‌شوند (ثبت‌شده) |
| Object Storage | ❌ — دیسک محلی (`NIMKAT_DATA_DIR`) | — | — | — | — | بودجه 128MB رسانهٔ ویرایشگر |
| **Render (هاستینگ)** | — | ⚠️ سرویس Demo ادعاشده؛ **از این محیط قابل راستی‌آزمایی نبود** | ❌ | — | پلن رایگان/پولی — تأیید نشده | staging/production: **هیچ deploy جدیدی نشد** |

**قاعدهٔ کلیدی تأییدشده:** هیچ سرویسی بدون تنظیم مالک جواب موفق نمی‌دهد («هیچ Mockی به‌جای سرویس واقعی جواب موفق نمی‌دهد» — `EXTERNAL-SERVICES-SETUP.md` مقدمه + تست‌های `zz-bx-group`/`ai-provider-faults`).

---

## ۱۷. باگ‌ها و بدهی‌ها (۱۵ ردیف با مدرک)

| # | بدهی | طبقه‌بندی | مدرک | شدت |
|---|---|---|---|---|
| ۱ | **۵ تست E2E permanently skip** (بنر خانه + ۴ حالت اسلایدر نظرات) پس از حذف UI در n26 | UI حذف‌شده + تست خاموش | `zz-ba3a8-home.spec.ts` خطوط ۳۰/۸۰/۱۱۵/۱۳۲/۱۴۵ | P1 (تصمیم مالک: بازگردانی یا حذف رسمی از Ledger) |
| ۲ | **Ledger قدیمی:** B-A8 (بنر/اسلایدر) و B-S4 (بخش UI پیشنهادها) همچنان DONE — با کدِ حذف‌شده مغایرت دارد | ناسازگاری مستندات | مقایسهٔ `REQUIREMENT-LEDGER.md` با `Home.jsx` (نبود import) | P1 |
| ۳ | **گزارش n28 + سطرهای SESSION-RECOVERY ۲۶–۲۸ در HEAD نیست** | سند یتیم | `4add228` فقط روی backup branch | P1 (بازیابی docs) |
| ۴ | **۱۶۷ `SELECT *`** در backend | کیفیت/امنیت داده | `grep -c "SELECT \*"` (یافتهٔ n28 بدون اصلاح) | P2 |
| ۵ | **بدون چارچوب versioned migration** (فقط IF NOT EXISTS + ۱۴ ALTER ad-hoc) | بدهی فنی | `db.js` + grep user_version خالی | P2 (برای DB تولیدی ریسک ارتقا) |
| ۶ | **بدون مانیتورینگ/لاگ خطای متمرکز** (صفر dep Sentry/…؛ `console.error` فرانت=۰؛ فقط `console.error` محلی کامپیوس‌ها) | عملیات | `package.json` + grep | P2 |
| ۷ | **TODO/FIXME/HACK = ۰** (نکتهٔ مثبت — ثبت به‌عنوان «بدهی ندارد») | — | grep امروز | — |
| ۸ | **دادهٔ seed نمونه:** مدیر `09120000000` + catalog demo در DB seed | دادهٔ ساختگی/عملیاتی | `db.js:163` + GO-LIVE سطر ۵۷ | P0 در deploy (باید جایگزین شود) |
| ۹ | **گردش‌های بدون ذخیره‌سازی واقعی:** برداشت استاد (B-S13)، دعوت پیامکی دوستانه، تسویه/استرداد خودکار، پرداخت تقسیمی | PARTIAL/NOT IMPLEMENTED | Ledger + `INTEGRATIONS-PAYMENTS-CHAT.md` | P1–P2 |
| ۱۰ | **مغایرت شمارش مستندات:** ماتریس ۳۰۲ API/۵۵صفحه/۱۰۲جدول در برابر ۲۱۹/۵۶/۱۰۴ امروز؛ `deploy.md` پورت 5173 در برابر GO-LIVE پورت 3000؛ **FINAL-CHANGELOG فقط v1.3.0 را پوشش می‌دهد** عنوان «جامع» دارد | ناسازگاری مستندات | grepهای امروز | P2 |
| ۱۱ | **Pin `next@16.4.2` + پذیرش 1 moderate advisory** (بدون 'use cache'، بدون edge، optimizer محلی) | امنیت پذیرفته‌شده | `46ae459` + `FINAL-RELEASE-REPORT` | P2 (تصمیم ثبت‌شده) |
| ۱۲ | **CSP/frame-ancestors/HSTS در لایهٔ proxy هنوز ست نشده** + باقی‌مانده‌های GO-LIVE (firewall، TLS، DNS، cron بکاپ، رفع trace در 500) | امنیت/استقرار | `GO-LIVE-CHECKLIST` سطرهای ۱۰/۵۰–۶۰/۷۲ | P0 در deploy |
| ۱۳ | **تست‌های اثر سطل:** rate-limit/تخفیف در رِران همان DB سبز نمی‌شوند؛ تست `zzz-bx-gateway-failclosed` عمداً DB را مسموم می‌کند (documented) | محدودیت هارنس | Ledger B-A2 + N21 §D | P3 (مستندشده) |
| ۱۴ | **محدودیت تک‌پروسه‌ای:** SSE/rate-limit/کامپیوس‌ها فقط single-process؛ cron داخلی بدون تک‌مبأ → قبل از چند-replica نیاز Redis/تک‌مبأ | زیرساخت | `INTEGRATIONS` + RC (بند ۷ N21) | P1 قبل از scale |
| ۱۵ | **AI streaming پیاده‌نشده (REM-1)، دارایی‌های ماسکت قدیمی مفقود، بدون تگ برای v1.9.8/v1.9.9/v1.10.0-rc.1، مأموریت m31 مفقود، دو API بدون مصرف‌کننده (§۱۱)** | نیمه‌کاره/گمشده | `46ae459`/n28/`git tag`/`git log --all` | P2 |

---

## ۱۸. بازبینی ویژهٔ M33 (کارایی) — با پاسخ صریح به سؤالات

**اسناد مرجع:** کامیت `3b7b040` (۱۰ فایل: پراکسی، layout، fonts.css، global/tailwind، تست بودجه، `perf/measure.mjs`، `baseline.json`، `after.json`، `.gitignore`) · اجرای امروز: تسویهٔ کامل سبز.

| ادعا | وضعیت بازبینی | مدرک |
|---|---|---|
| gzip پاسخ‌های API | ✅ **کد هست و درست است** — GET با `accept-encoding: gzip`، جسم ≥۱KB، type فشرده‌شدنی، بدون `content-encoding` قبلی، سطح ۶؛ 204/304 استثنا | `route.ts:181-195` |
| 304/شرطی | ✅ `if-none-match`/`if-modified-since` در allowlist هدرهای ارسالی + `cache:'no-cache'` برای دور زدن دریافت `no-cache` توسط undici (ریشهٔ قبلی 304→500) + نگهبان `byteLength>0` برای بدنهٔ null | `route.ts:13-16`, `:104-110`, `:200-203` |
| Cache-Control/Vary | ✅ پیش‌فرض `private, no-cache` برای GET بدون هدر + `Vary: Accept-Encoding` افزوده‌شده | `route.ts:145-155` |
| fallback چندمرحله‌ای | ✅ کاندید محلی → (در Render) `nimkat-backend.onrender.com`؛ خطای 502 غیر-JSON → کاندید بعدی؛ نهایی 503 با Retry-After فارسی | `route.ts:52-124` |
| preload فونت | ✅ ۵ وزن preload می‌شود: Regular با اولویت عادی + ۴ وزن با `fetchPriority="low"` | `layout.tsx:32-39` |
| fallback metric-matched | ✅ `@font-face` برای ۸ وزن با `font-display: swap` + خطای m33 (تغییر `text-wrap` در `here`) برای تطبیق metric | `fonts.css` |
| بودجه‌ها در `npm test` | ✅ (۸ فونت ≤۲۶۵KB، تصاویر، chunkها با headroom ~10٪؛ بدون build رد نمی‌شود) | `perf-budgets.test.ts` |

### پاسخ صریح به سؤالات مطرح‌شده:

1. **تطابق شرایط baseline/after با ۴۸ در برابر ۹۶ اجرا:** شرایط **یکسان** ثبت شده (slow3G: 400ms/50kbps، `promoDismissed:true`، UA یکسان، روش INP لابراتواری یکسان)؛ تنها تفاوت = تعداد ویوپورت: baseline فقط `desktop+mobile` (۴۸ اجرا)، after چهار ویوپورت (۹۶ اجرا). **مقایسهٔ عددی فقط روی ۴۸ اجرای مشترک desktop+mobile انجام شد** (امروز از خود JSONها تأیید کردم: baseline shared=48، after shared=48). مقایسهٔ خام ۴۸ با ۹۶ نامعتبر بود — چنین مقایسه‌ای گزارش نشده است.
2. **LCP خانه:** ⚠️ **قابل استناد نیست.** baseline: ۶ اجرای خانه → **۶/۶ LCP=null**؛ after: ۱۲ اجرا → **۸ null + ۴ مقدار (۱۶۴–۳۲۸ms، میانه ۲۵۲)**. با `lcpAttempts=5` و ثبت تصادفی ~۳۰–۴۰٪ (عناصر `IMG.hero-photo` یا H1)، هر ادعای «بهبود LCP خانه» **رد یا تأیید نشده — فقط محدودیت ابزار**. (این صادقانه‌ترین جمع‌بندی موجود است.)
3. **آیا preload اضافی است؟** پنج درخواست اضافهٔ شبکه در همهٔ صفحات (۴ تا با `fetchPriority=low` که در لود اولویت پایین می‌گیرند). هزینهٔ واقعی و اندازه‌گیری‌شده: صفحهٔ login (کوچک‌ترین) حدود **+۳۱KB سرد** و در Slow3G روی login/search حدود **+۲–۳٪**. ارزش: کاهش CLS ناشی از swap فونت (CLS کلاس 0.1654 قبل → زیر ۰.۱ هدف بودجه). **قضاوت: برای سایت متنی/فارسی توجیه‌پذیر است؛ برای LCP login خالص هزینهٔ خالص است** — تصمیم بر مبنای CLS سراسری گرفته شده نه LCP یک صفحه.
4. **ارزش +۳۱KB لاجین:** پاسخ بالا — هزینهٔ محدود، فایدهٔ اصلی CLS کل سایت؛ اگر مالک صفحهٔ login را بهینهٔ محض بخواهد، تنها Regular می‌تواند preload شود (تغییر کدِ نیازمند تأیید — انجام نشد).
5. **آیا بهینه‌سازی‌ها در Render هستند؟** ❌ **خیر.** M33 کاملاً محلی است؛ هیچ deploy‌ای انجام نشده (گیت تأیید مالک). کد gzip/304 در پراکسی Next زمانی فعال می‌شود که نسخهٔ جدید deploy شود. وضعیت زندهٔ Render امروز تأیید نشد (عدم دسترسی شبکه).
6. **آیا بودجه‌ها از مقادیر فعلی «کپی» شده‌اند؟** **عمدتاً بله — و این را صریح ثبت کرده‌ایم:** کامنت تست می‌گوید «derived from the measured baseline/after state … with ~10% headroom». یعنی بودجه‌ها **نگهبان رگرسیون**‌اند نه هدف کاربری؛ استثنا: CLS ≤ 0.1 هدف شناخته‌شدهٔ Web Vitals است. خطر: اگر امروز متریک بد باشد، بودجه آن را «طبیعی» فرض می‌کند — به همین دلیل LCP/INP بودجهٔ سخت‌گیرانه ندارند و در گزارش به‌عنوان «پایش» نه «تضمین» آمده‌اند.
7. **واحد INP:** با keystroke لابراتواری (Event Timing, durationThreshold=16) سنجیده شده — **تقریبی است، INP میدانی نیست**.
8. **preload در Render:** وقتی deploy شود، فایل‌های `/fonts/*` از CDN/سرور خود Next سرو می‌شوند (هدر `Cache-Control` هفتگی قبلاً در n21-23 اضافه شده) — اما **بدون deploy هیچ‌کدام روی بازدیدکننده اثر ندارد**.

---

## ۱۹. جدول تطبیق ادعاهای قبلی با کد/واقعیت

| ادعا (سند/کامیت) | تاریخ | واقعیت امروز | حکم |
|---|---|---|---|
| N21: **IMPLEMENTATION: COMPLETE** (۴۱ ردیف) | 12-07 | در زمان خود درست بود؛ **امروز B-A8 (بنر/اسلایدر) و بخش UI B-S4 با کد حذف‌شدهٔ n26 مغایرت دارند** و Ledger به‌روز نشده | ⚠️ **قدیمی/نیازمند اصلاح** |
| N21: LOCAL VERIFICATION 101/101 | 12-07 | ران تاریخی؛ **امروز 147/147 + 127/127 + 116+5skip** (رشد طبیعی تست) | ✅ تأییدشده با عدد جدید |
| N21: DEPLOYMENT-PRODUCTION NOT READY | 12-07 | همچنان درست — حتی یک deploy هم بعد از آن نشده | ✅ |
| n24: PASSED WITH RESTRICTIONS (soak 127k صفر خطا) | 12-07 | مدرک در گزارش؛ **امروز تکرار نشد** (بدون اجرای مجدد بار) | ⚠️ تأییدنشده در این ممیزی |
| n25: READY WITH OWNER ACTIONS + ZIP 1.0.0 | 12-07 | `dist/nimkat-final-delivery-1.0.0.zip` + SHA256SUMS + MANIFEST موجود ✓؛ اقدامات مالک در GO-LIVE همچنان unchecked | ✅ بخشی تأیید (فایل‌ها) / اقدامات باز |
| ماتریس S8: ۳۰۲ API / ۵۵ صفحه / ۱۰۲ جدول / ۱۲۱ تست / ۱۰۹ vitest | 12-06 | ۲۱۹ (روش من) / ۵۶ / ۱۰۴ / ۱۴۷ / ۱۲۷ | ⚠️ اختلاف روش+رشد؛ عدد امروز ملاک |
| Staging: CONDITIONALLY READY | 12-06 | شرط‌ها (کلیدهای خارجی) بازند؛ اجرای staging از سندباکس ناممکن بود | ✅ |
| Ledger: «همه DONE جز B-X6/B-S13» | 12-07 | به‌جز مغایرت B-A8/B-S4 (بدهی §۱۷.۲) بقیه ردیف‌ها با کد/تست امروز سازگارند | ⚠️ با اصلاح جزئی |
| SESSION-RECOVERY سطر ۱۴: «کد اپ در `56ac3d8` == HEAD؛ ریشهٔ اختلاف = احتمال deploy از main یا DB خالی» | 12-06 | آن زمان ممکن است درست بوده؛ **امروز HEAD ده کامیت جلوتر است و هیچ deploy رخ نداده**؛ وضعیت زنده نامشخص | ❓ تأیید نشده |
| M33 (grooming پیام کامیت): «AI = no path» | 12-08 | ❌ **نادرست** — مسیر AI در `backend/src/modules/support/answer.js` هست (KB + Ollama)؛ grep من آن زمان `ollama` را پوشش نداده بود | ❌ **تصحیح شد** (§۱۲) |
| RC: «نصب از صفر ✓، backup/restore ✓، ۱۰۴ جدول» | 12-06/07 | با اجرای امروز سوئیت‌ها روی DB تازه سازگار است | ✅ |
| n28: «۵۹/۵۹ بازدید تمیز، backend 139/139» | 12-07 | **در HEAD موجود نیست؛ فقط روی backup branch** — ادعا قابل‌استناد نیست مگر با بازیابی سند | ⚠️ یتیم |
| «سند ۲۰ آبان مبنای کار» | — | ❗ **هرگز ارائه نشد**؛ تطبیق واژه‌به‌واژه نشد (اعتراف N21)؛ OBS-17/OBS-5/PENDING | ❗ خلأ بزرگ — حدس زده نشد |

---

## ۲۰. درصد واقعی تکمیل (۱۰ حوزه، وزن‌دهی، عدم قطعیت)

> **دو عدد متفاوت را از هم جدا نگه می‌داریم:** «تکمیل کد/قابلیت داخلی» در برابر «آمادگی عرضهٔ واقعی». هر دو برآورد **قضاوتی‌اند** (بازه داده می‌شود، نه نقطهٔ جعلی).

| حوزه | وزن | کد/تست داخلی | آمادگی عرضه | دلیل شکاف |
|---|---|---|---|---|
| Auth/OTP | 10 | 90٪ | 45٪ | بدون SMS واقعی ورود production ندارد |
| دانش‌آموز | 12 | 90٪ | 70٪ | وابستگی مستقیم کمتر |
| استاد | 10 | 85٪ | 55٪ | درآمد→برداشت PARTIAL |
| رزرو/پرداخت/کیف | 15 | 75٪ | 35٪ | درگاه BLOCKED + تسویه/استرداد خودکار غایب |
| کلاس/منابع | 10 | 85٪ | 50٪ | Skyroom/ClamAV وصل نیستند |
| Club/League | 8 | 90٪ | 75٪ | خاموش‌بودن‌ها تصمیم مالک است |
| نقشه/کشف/جستجو | 7 | 92٪ | 85٪ | دو API بدون UI فعال |
| ارتباطات | 8 | 85٪ | 60٪ | AI streaming ناقص؛ ایمیل غایب؛ SSE تک‌پروسه |
| ادمین/ویرایشگر | 10 | 90٪ | 75٪ | اقدامات GO-LIVE باز |
| زیرساخت/استقرار | 10 | 55٪ | **25٪** | هیچ deploy جدید؛ staging ناممکن؛ CI غیرفعال؛ مالک/TLS/DNS/بودجه باز |
| **جمع وزنی** | 100 | **≈ 84٪** (بازهٔ معقول ۸۰–۸۸) | **≈ 52٪** (بازه ۴۵–۵۸) | |

**تفسیر:** ≈۸۴٪ یعنی «کدِ قابلیت‌های داخلی عملاً کامل است و تست دارد»؛ ≈۵۲٪ یعنی «نصف راهِ رسید به محصول واقعیِ استفاده‌پذیر برای کاربر نهایی مانده» — آن نیمه عمدتاً **غیرکدی** است: اتصال سرویس‌ها، اقدامات زیرساختی مالک، deploy و تأییدهای انسانی. عدم قطعیت بزرگ: وضعیت زندهٔ Demo/Render (بدون دسترسی شبکه) و محتوای سند گمشدهٔ ۲۰ آبان.

---

## ۲۱. Backlog اولویت‌بندی‌شده (P0–P3)

### P0 — برای هرگونه عرضه/استقرار (بلوک‌کننده)

| مورد | معیار پذیرش | پیچیدگی | هزینه |
|---|---|---|---|
| اتصال Kavenegar + قالب OTP | ورود واقعی یک شماره → SMS → verify → کوکی | کم (تنظیم ادمین) | حساب/کلید — مالک |
| اتصال Zarinpal (merchant واقعی، sandbox=false) | تراکنش واقعی + callback سالم + reconcile دستی یک مورد | متوسط | قرارداد — مالک |
| اقدامات GO-LIVE (سرور، دامنه، TLS، nginx با `proxy_buffering off`، فایروال، `NODE_ENV=production`، secretها، جایگزینی شمارهٔ مدیر seed) | چک‌لیست GO-LIVE تیک‌خورده + `readiness` بررسی‌شده | متوسط | سرور/دامنه — مالک |
| **بازبینی مالک روی مغایرت Ledger (بنر/اسلایدر): بازگردانی یا حذف رسمی ردیف** | Ledger با واقعیت هم‌خوان + تکلیف ۵ تست skip | کم | بدون |
| تصمیم دربارهٔ سند ۲۰ آبان و OBS-17/OBS-5 | یا سند ارائه شود یا ردیف‌ها رسماً بسته/لغو شوند | کم | بدون |

### P1 — کیفیت/پایداری قبل از رشد

| مورد | معیار پذیرش | پیچیدگی | هزینه |
|---|---|---|---|
| بازیابی گزارش n28 + سطرهای ۲۶–۲۸ SESSION-RECOVERY به HEAD (docs فقط) | فایل‌ها در درخت اصلی؛ SHA ثبت | کم | بدون |
| تسویه/استرداد/تطبیق خودکار درگاه + پرداخت تقسیمی (اگر خواسته شود) | تست‌های پذیرش گردش کامل | زیاد | بدون (کد) |
| تگ‌گذاری v1.9.8/v1.9.9/v1.10.0-rc.1 + bump نسخهٔ بعد از m32/m33 | `git tag` منظم + نسخهٔ package هم‌خوان | کم | بدون |
| CI واقعی (اجرای تسویهٔ سبز روی push — بدون تست موبایلی/شبکه‌ای طبق مصوبه) | workflow اجراشده سبز | متوسط | رایگان در حد پلن |
| تصمیم scale: Redis/pubsub یا رسماً تک‌نسخه‌ای ماندن | سند معماری + readiness چند-replica | زیاد | در صورت انتخاب |

### P2 — بهبود فنی

| مورد | معیار پذیرش | پیچیدگی |
|---|---|---|
| کاهش تدریجی `SELECT *` (۱۶۷ مورد) در مسیرهای حساس | grep کاهشی + تست‌ها سبز | متوسط |
| چارچوب versioned migration (مثلاً `PRAGMA user_version` + دفترچهٔ ALTER) | ارتقای schema روی DB موجود در تست | متوسط |
| AI streaming (REM-1) یا حذف رسمی از محدوده | تصمیم + پیاده‌سازی یا بستن REM | متوسط |
| مانیتورینگ سبک خطاهای production (لاگ ساخت‌یافته + هشدار) | رویداد خطا در یک درخواست خراب دیده می‌شود | متوسط |
| یکدست‌سازی مستندات (پورت‌ها، FINAL-CHANGELOG، شمارش‌ها) | grep مغایرت = ۰ | کم |
| تست بار روی سرور واقعی (REM-2، `load-test.mjs`) | گزارش RPS/تاخیر واقعی | متوسط |

### P3 — خوش‌سلیقگی/بعدی

دارایی‌های ماسکت قدیمی · bundle analyzer (در صورت تغییر قید) · حذف/فعال‌سازی دو API یتیم با تصمیم مالک · مستندسازی ابزارهای دستی `frontend/tools` در یک راهنمای واحد · بازنگری pin بعد از رفع advisory بعدی Next.

---

## ۲۲. محدودیت‌های این ممیزی و خلأهای اطلاعاتی (بدون پرکردن با فرضیه)

1. **عدم دسترسی شبکه به render.com/onrender.com** → وضعیت زندهٔ Demo/Production/Staging **تأیید نشده** (ادعاهای سطرهای ۹/۱۴ SESSION-RECOVERY فقط نقل‌قول‌اند).
2. **سند اصلی «نظرات، ایرادات و پیشنهادهای اصلاحی نیمکت — ۲۰ آبان ۱۴۰۵» هرگز در دسترس نبود** → تطبیق بندبه‌بند با اصل سند ممکن نشد (Ledger از نقل‌قول‌های نشست ساخته شده).
3. **اسناد نشست S7 (ماتریس، staging audit، evidence، تعریف OBS-17/OBS-5/CF-B14 و ۱۳ مورد سازنده) هرگز commit نشد و از دست رفت** — قابل‌بازیابی نیست مگر از حافظهٔ مالک.
4. **Shallow clone در `f19f5e1`** → ۲۴ کامیت اول (v1.0–v1.4) در HEAD قابل‌ردیابی نیست؛ از برانچ‌های قدیمی ریموت خوانده شدند.
5. **گزارش n28 در HEAD نیست** → ادعاهای ۵۹/۵۹ و چک‌لیست ۳۱موردی فقط از پیام کامیت قابل استناد است، نه متن سند.
6. **بدون کلید/حساب هیچ سرویس خارجی** → هزینه‌ها و رفتار production هر ۵ سرویس وصل‌شدنی **تأیید نشده**؛ هیچ قیمتی در repo نیست.
7. **مأموریت m31 هیچ ردّی ندارد** → نمی‌دانیم لغوشده بود یا فراموش شد.
8. **نتایج تاریخی بار/هازو (n24) و نصب ZIP (n25) در این مأموریت تکرار نشدند** — فقط فایل‌ها/اسنادشان راستی‌آزمایی شد.
9. **Google Drive این گفتگو خاموش است** — استفاده‌ای نشد و اطلاعاتی از آن نیامد.
10. LCP خانه و INP لابراتواری **محدودیت ابزار** دارند (§۱۸) — هیچ عددی از آن‌ها به‌عنوان واقعیت بازار ارائه نشده.

---

## ۲۳. نتیجهٔ نهایی (سه‌گانهٔ صادقانه)

1. **پیاده‌سازی داخلی: تقریباً کامل و پوشش‌تست‌شده (≈۸۴٪).** باتری امروز: 147/147 بک‌اند، 127/127 واحدی، tsc 0، build ✓، Playwright 116+5skip+0fail روی DB تازه. هیچ باگ فعالِ شناخته‌شده‌ای در مسیرهای اصلی دیده نشد؛ TODO در سورس صفر است؛ سرویس‌های خارجی به‌جای Mock بودن، صادقانه fail-closed‌اند.
2. **آنچه «کامل گزارش شده ولی امروز کامل نیست»:** (الف) بخش‌های حذف‌شدهٔ خانه در Ledger بدون به‌روزرسانی مانده‌اند و ۵ تستشان خاموش است؛ (ب) گزارش n28 و سطرهای ۲۶–۲۸ بازیابی در HEAD نیستند؛ (ج) شمارش‌های قدیمی ماتریس با واقعیت اختلاف روشی/رشد دارند؛ (د) «سند ۲۰ آبان» هرگز نیامد و تطبیق واقعی هرگز انجام نشد؛ (هـ) m31 مفقود است؛ (و) ادعای M33 دربارهٔ نبود مسیر AI نادرست بود (تصحیح شد).
3. **آمادگی عرضهٔ واقعی: نیمهٔ دوم راه (≈۵۲٪).** بلوکرها عمدتاً بیرونی/غیرکدی‌اند: اتصال SMS و درگاه (نیاز مالک)، اقدامات GO-LIVE، عدم امکان deploy از این محیط بدون تأیید صریح، CI غیرفعال، و محدودیت‌های تک‌پروسه‌ای قبل از scale. **هیچ deploy‌ای در این مأموریت انجام نشد و طبق قاعدهٔ دائمی، تا تأیید صریح مالک هم انجام نخواهد شد.**

**وضعیت Git در پایان ممیزی:** بدون هیچ commit/push/تغییری؛ تنها فایل جدید همین گزارش است.

---

## ۲۴. به‌روزرسانی نهایی m34 (۲۰۲۶-۱۲-۰۹)

> این بخش **وضعیت پس از مأموریت m34** را ثبت می‌کند. درصدهای داخلی این سند (کد ≈۸۴٪ / عرضه ≈۵۲٪) **بدون شواهد اندازه‌گیری جدیدِ هم‌ارز تغییر نکرده‌اند** و همچنان همان‌اند.

### ۲۴.۱ تفکیک اجباری وضعیت قابلیت‌ها

| دسته | موارد |
|---|---|
| **پیاده‌سازی‌شده** | تمام ماژول‌های §۴ باقی‌مانده (بند B-A8 پس از بازیابی بنر+اسلایدر m34، B-S4، کلوپ، فروشگاه، چت، پشتیبانی، صفحه‌ساز، خانواده، گزارش‌ها). حذف‌ها/غیاب‌های فهرست‌شده در §۲۱ بخش‌های الف–هـ **رفع یا بازیابی** شدند (بنر/اسلایدر/۵ تست/اسناد n28 و SESSION-RECOVERY). |
| **تست‌شده** | backend **147/147** · vitest **127/127** · tsc **0** · build **✓** · Playwright **121/121** (DB تازه، serial، شامل ۵ تست B-A8 که قبلاً skip بود و `test.skip` سراسری=**۰**) — همه در تاریخ ۲۰۲۶-۱۲-۰۹. |
| **تأییدشده در مرورگر** | SSR خانه (بنر + «نظرات تأییدشده»)، `/classes`، `/login`، `/blog`، `/panel` با کد 200 در نصب ZIP؛ رفتار UI بنر/اسلایدر/نقشه/نظرات در سوئیت Playwright (واقعی، نه mock برای مسیر اصلی). **ادعای تأیید بصری دستی توسط مالک: انجام‌نشده.** |
| **متصل به سرویس واقعی** | **فقط داخلی‌ها:** OTP محلی dev، کیف پول `local_dev`، دانش پایهٔ (KB) پشتیبانی. **هیچ** سرویس خارجی (زرین‌پال/کاوه‌نگار/Skyroom/ClamAV/Ollama) متصل نشده — بدون کلید مالک. |
| **آماده Production** | بستهٔ `dist/nimkat-release-9316232.zip` (SHA-256 ثبت‌شده) + نصب تمیز + ارتقا از 1.0.0 + Backup/Restore آزموده‌شده. **مشروط** به بندهای «مسدود خارجی» و «تصمیم مالک» و انجام Deploy با تأیید صریح. |
| **مسدود خارجی** | درگاه زرین‌پال (merchantId+HTTPS)، پیامک کاوه‌نگار (کلید+الگو+سیم‌کشی در auth)، کلاس آنلاین Skyroom (کلید+دامنه)، اسکن ClamAV (آدرس سرور). جزئیات: `docs/release/EXTERNAL-SERVICES-READINESS.md`. |
| **نیازمند تصمیم مالک** | ۱) فعال/نکردن درگاه واقعی ۲) سیم‌کشی SMS ۳) سرنوشت UI کلاس آنلاین ۴) فعال‌سازی CI یا پذیرش دستی‌بودن ۵) زمان‌بندی Deploy (تأیید صریح الزامی) ۶) تکلیف Streaming پشتیبانی (REM-1). |

### ۲۴.۲ ادعاهای این سند پس از m34

- §۲۱ الف (بنر/اسلایدر غایب) و ب (۵ تست خاموش) → **رفع شد** (بازیابی + فعال‌سازی با شواهد بالا).
- §۲۱ ج (اسناد n28/SESSION-RECOVERY) → **بازیابی شد** (مراجع `4add228`؛ سطر ۲۶ ناموجود اعلام شد).
- §۲۱ و (ادعای نبود مسیر AI) → همچنان **نادرست** اعلام می‌شود؛ وجود کد از کامل‌بودن قابلیت جداست (Streaming پیاده‌نشده).
- بدهی `SELECT *` = **۱۶۷** (شمارش جدید m34، بدون بازنویسی) · CI = فقط `docs/ci.yml.example` · cron تک‌پردازشی `setInterval` 60s تک‌نمونه‌ای.
- نتیجهٔ نهایی سه‌گانهٔ §۲۳ با اصلاح «۵ تست خاموش →۰ skip» و «بدون نصب ZIP → نصب/ارتقا/backup آزموده‌شده» **به‌روز** است؛ درصدها بدون شواهد جدید ثابت‌اند.

**وضعیت Git در پایان m34:** commit `9316232` روی `arena/a0252607-nimkat` (push‌شده)؛ بستهٔ Release در `dist/`. همچنان **هیچ Deployی انجام نشده است.**
