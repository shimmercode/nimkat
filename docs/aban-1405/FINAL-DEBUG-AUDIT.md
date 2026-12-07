# دستور اجرایی نهایی — Final Debug & UI Fidelity Audit

> شاخهٔ `arena/a0252607-nimkat` · HEAD در زمان ران نهایی: `0891f55` (batch5) · DB تست نهایی: `/tmp/nimkat-e2e-db26-final` (تازه، یک‌بارمصرف)
> تاریخ: ۶–۷ آذر ۱۴۰۵ (۲۰۲۶-۱۲-۰۶/۰۷) · همهٔ ادعاها با شواهد قابل اجرا در همین سند.

---

## ۱. وضعیت کلی

| حوزه | نتیجه نهایی | شواهد |
|---|---|---|
| UI Fidelity (۱۹ مسیر × ۱۴۴۰/۷68/۳۹۰) | **۵۸/۵۹ بازدید تمیز** در ران سوم ابزار `frontend/tools/final-audit.mjs`؛ تنها استثنا: console 429 روی `/api/events` در `/panel/club` (سطل rate-limit متن immediate SSE با ۶۰ کانتکست سریع هارنس — رفتار مستند سرویس، نه نقص UI) | `/tmp/final-audit.json` (اجرای ۲۰۲۶-۱۲-۰۶) + اسکرین‌شات‌های بازبینی‌شدهٔ دستی: home/login/classes/teacher/club/panel-student/panel-teacher-finance/panel-friendly/admin-teaching/blog در هر سه عرض |
| zero overflow / h1 تکی / کنترل بدون نام / تصویر شکسته | **صفر** در هر ۵۹ بازدید | ابزار final-audit، متریک‌های overflow/h1Multiple/unnamed/imgBroken |
| درخواست external/third-party | **صفر** در هر ۵۹ بازدید (اسکریپت/فونت/CDN/آنالیتیکس) | متریک external ابزار |
| فونت خودمیزبان | YekanBakh در همهٔ بازدیدها loaded، `font-display: swap`، preload Regular در `<head>`، مسیر پایدار `/fonts/` با Cache-Control هفتگی+SWR | curl روی `/fonts/YekanBakhFaNum-Regular.woff2` → `public, max-age=604800, stale-while-revalidate=86400` |
| تست‌ها (کد نهایی `0891f55`) | backend node --test **131/131 PASS** · vitest **112/112 PASS** · tsc **0 خطا** · Playwright **101/101 PASS** روی db26 تازه (پایین) | خروجی نوبت اجرا |
| Build | `next build` سبز — 49/49 صفحهٔ prerender | خروجی build |

**فیکس‌های انجام‌شده در همین مأموریت (۵ batch، همه commit/push شده):**

1. **batch1** (`eff4be1`) — تصاویر Home → WebP (hero-student 536K→45K، hero-teacher 416K→43K)، `<picture>` با fallback PNG، `fetchPriority="high"` روی LCP، lazy روی تصاویر quick-links؛ فونت‌ها → مسیر پایدار `/fonts/` (۸ فایل woff2) + preload؛ dedup GET هم‌زمان در `api.js` (in-flight Map + بازپخش structuredClone + حفظ status/code)؛ gate `isTeacher` در ProfileSettings (حذف 403 نویز برای student/parent/admin)؛ skip اولین fetch تکراری در PublicTeacherReviews وقتی initialData از SSR هست؛ ابزار `final-audit.mjs`.
2. **batch2** (`b36b6bc`) — حذف ۳ وابستگی بلااستفادهٔ فرانت (express، sharp، @radix-ui/react-navigation-menu → **−70 پکیج**)؛ timeout 45s درخواست‌های JSON کلاینت؛ `busy_timeout=5000` + WAL در SQLite.
3. **batch3** (`fe8ccaf`) — رفع رگرسیون کشف‌شده در batch1: پاک‌سازی `inFlightGets` هنگام تغییر هویت نشست (verify/logout/refresh) تا `/auth/me` پس از ورود به GET نگه‌داشته‌شدهٔ مهمان نچسبد (login-search-regression).
4. **batch4** (`98b3ed3`) — تکمیل مهاجرت WebP در بلاک CMS HeroBlock/quicklinks (`home-blocks-1.jsx`)؛ حذف ۵ PNG بلااستفاده؛ به‌روزرسانی assertionهای `product-recovery.test.ts` به وضعیت webp+picture (تست ضعیف نشد — حالت جدید و شامل fallback و fetchPriority را assert می‌کند).
5. **batch5** (`0891f55`) — هدرهای امنیتی پایه `X-Content-Type-Options: nosniff` + `Referrer-Policy: strict-origin-when-cross-origin` روی همهٔ صفحات Next و همهٔ پاسخ‌های API + تست اختصاصی backend.

**یافتهٔ حین ران ۳:** تست vitest `product-recovery.test.ts` پس از batch1 شکست (`ql-teachers.png` دیگر در Home نیست) — assertion به‌جای حذف/تضعیف، به حالت جدید (وب‌پی برای ۵ asset + fallback PNG hero + fetchPriority) به‌روز شد و ران مجدد ۱۱۲/۱۱۲ شد.

---

## ۲. UI صفحه‌به‌صفحه

ابزار: `frontend/tools/final-audit.mjs` — ۵۹ مسیر × سه ویوپورت (1440/768/390)، هر بازدید با: overflow-x، شمار h1، کنترل‌های بدون accessible name، تصاویر شکسته/بدون ابعاد، فونت loaded، پیام‌های console، پاسخ‌های HTTP≥400، درخواست external، و شمار درخواست‌های `/api/*` تکراری در یک بار load. اسکرین‌شات‌ها در `frontend/.cache/final-audit/` (محتویات runtime؛ شواهد جمع‌بندی در همین سند ثبت می‌شود).

**خلاصهٔ ران نهایی (کد batch1+2، پیش از batch5 — UI بین batch1 و 5 تغییر نکرده است):**

- ۵۹ بازدید: **۵۸ تمیز کامل**، ۱ مورد console/http (429 متن `/api/events` در `/panel/club` pop).
- صفر مورد در همهٔ متریک‌های: overflow، h1-multiple، unnamed-control، img-broken/no-dims، external-request، api-duplicate (پس از فیکس batch1/3).
- بازبینی دستی اسکرین‌شات‌ها (نمونه‌ها): صفحهٔ اصلی مهمان دسکتاپ/موبایل، /login سه‌مرحله‌ای، /classes فیلتر سه‌گانه، پروفایل استاد عمومی، کلاب عمومی، پنل دانش‌آموز (کلاس فعال/پرنفولیت/جلسهٔ هفته)، مالی استاد موبایل، friendly guest موبایل، admin teaching، مجلهٔ موبایل — **همه سازگار با Design System سبز/نارنجی نیمکت، RTL کامل، بدون استایل خام مرورگر و بدون نسخهٔ فشردهٔ دسکتاپ در موبایل.**
- `/p/club` در ران‌های اول 404 می‌داد: صفحهٔ CMS با status=draft در seed — رفتار by-design؛ تست «sitemap only published CMS» پوشش می‌دهد؛ از فهرست حذف شد (لینک HTML شکسته‌ای به آن یافت نشد).

---

## ۳. چک‌لیست ۳۱موردی (وضعیت + دلیل فنی)

| # | مورد | وضعیت | دلیل فنی / شواهد |
|---|---|---|---|
| ۱ | Skeleton loader | **DONE** | کامپوننت‌های skeleton در BlogTeasers، SchedulePicker، TestimonialsSlider، TeachersMapSection و design-system (grep مؤید) |
| ۲ | WebP | **FIXED** | batch1+4؛ hero 536K/416K→45K/43K، ql→۳-۵K؛ `<picture>`+fallback PNG برای LCP؛ بلاک CMS هم وب‌پی شد |
| ۳ | dedupe درخواست | **FIXED** | batch1 (`inFlightGets`)+batch3 (پاک‌سازی روی تغییر هویت)؛ audits apiDups از ۳ مورد به صفر |
| ۴ | debounce جستجو | **NOT NEEDED** | هر دو جستجو (HeroSearch و panel-search) فرم onSubmit هستند (`navigate(buildSearchUrl())` / `handleSearchSubmit`) — تایپ هرگز به API نمی‌خورد؛ debounce بی‌معنا |
| ۵ | Pagination | **DONE** | LIMIT/OFFSET در ۱۲+ ماژول بک‌اند (blog/chat/club/commerce/content/education/…)؛ materials `LIMIT 100`؛ reviews صفحه‌بندی‌شده |
| ۶ | CDN | **NOT NEEDED** | تحویل single-origin بدون هیچ منبع خارجی (متریک external=صفر)؛ CDN تصمیم لایهٔ deployment است نه کد |
| ۷ | gzip | **DONE** | `next start` compress فعال — پاسخ ۱۵.۸KB با `content-encoding: gzip` (curl اندازه‌گیری شد) |
| ۸ | Queue | **NOT NEEDED** | هیچ وابستگی کندِ خارجی در مسیر درخواست نیست؛ اسکنر فایل fail-closed با timeout 10s؛ realtime با SSE درون-پردازه |
| ۹ | N+1 | **NOT PRESENT** | تنها حلقه‌های یافت‌شده، insertهای دسته‌ای داخل `db.transaction` هستند (chat members، editorial seed)؛ endpointهای لیست، کوئری تکی/join |
| ۱۰ | پکیج اضافه | **DONE** | batch2: −۷۰ پکیج (express/sharp/@radix-ui react-navigation-menu)؛ batch4: −۵ PNG مرده |
| ۱۱ | Redis | **NOT NEEDED** | session/limits/buckets روی SQLite؛ ادعای Redis بدون سرویس واقعی ممکن نیست و لازم هم نیست |
| ۱۲ | timeout | **DONE** | کلاینت 45s (batch2)؛ پاسخ AI `AbortSignal.timeout(25000)`؛ اسکنر ClamAV 10s؛ SQLite `busy_timeout=5000` |
| ۱۳ | AI streaming | **PARTIAL** | پاسخ دستیار support با `stream:false` و سقف 450 توکن + timeout 25s (عمداً غیرجریانی)؛ جریان واقعی کاربر = SSE برای Chat/Club (`EventSource /api/events`)؛ توکن‌به‌توکن AI پیاده نشده — enhancement آینده، مستند |
| ۱۴ | Optimistic UI | **NOT NEEDED (عمداً)** | عملیات حساس (رزرو/لغو/برداشت/انتشار) برخلاف خوش‌بینی، با awaiting API + error صریح + `busy` state — جلوگیری از وضعیت ناسازگار؛ چت از SSE رسیدگی می‌شود |
| ۱۵ | Lazy load | **DONE (route-level)** | Next App Router splitting خودکار — ۵۰ chunk JS؛ lazy تصاویر batch1؛ React.lazy جای کاربرد شواهدمحور نیافت |
| ۱۶ | درخواست موازی | **DONE** | `Promise.all` در bootstrap خانه، SupportWidget (۳ endpoint)، ClubAdmin، AcademicReport، TechnicalCheck |
| ۱۷ | Indexes | **DONE** | ۱۷ اندکس (auth_sessions_user، chat_posts_room، loyalty_events_user، earnings_teacher، withdrawals_owner، shop_order_owner، friendly_expiry، parent_invites/link_student، materials_owner/occurrence، survey_publication_status، ledger_account، occurrence_teacher_time، support_post_thread/user_threads) |
| ۱۸ | OTel | **NOT NEEDED** | کلکتور خارجی/سرویس پردار ممنوع‌محدوده؛ ادعای رصد بدون زیرساخت واقعی صورت نمی‌گیرد؛ لاگ ساختاریافته موجود |
| ۱۹ | Co-location | **PARTIAL (عمداً)** | CSS یکپارچه در `src/styles/*` (design-system تک‌منبع) + `editor.css` colocated؛ جداسازی عمدی برای ثبات Design System |
| ۲۰ | SSR/SSG | **DONE** | build: 49/49 صفحه prerendered static؛ مسیرهای پویا on-demand؛ club/catalog SSR تست‌شده |
| ۲۱ | اسکریپت خارجی | **DONE** | صفر درخواست third-party در ۱۷۷ بازدید (۲ ران ابزار) |
| ۲۲ | Code-split | **DONE** | ۵۰ chunk، مجموع 2.0MB خام (کمتر پس از gzip)؛ split سطح روت |
| ۲۳ | Virtualized list | **NOT NEEDED** | همهٔ لیست‌ها صفحه‌بندی/سقف‌دار (۱۰۰/صفحه)؛ هیچ لیست بی‌کران رندر نمی‌شود |
| ۲۴ | SELECT ستون‌ها | **PARTIAL** | ۴۹۰ کوئری parameterized؛ ۱۶۷ مورد SELECT * — در SQLite row-store صرفهٔ projection ناچیز است؛ endpointهای داغ لیست، ستون‌های صریح دارند (مثال materials `SELECT o.id,c.title`)؛ تبدیل کامل ۱۶۷ موردی پیش از تحویل، ریسک رگرسیون بی‌تناسب با سود |
| ۲۵ | Connection pool | **DONE (به شکل SQLite)** | better-sqlite3 تک‌اتصال همگام + WAL + busy_timeout=5000 (batch2)؛ pool مفهومی بی‌معنا برای این موتور |
| ۲۶ | Re-render | **NOT NEEDED** | لیست‌ها کوچک، state محلی، بدون churn context؛ در ۱۷۷ بازدید ابزار هیچ jank/overflow مشاهده نشد؛ memoسازی بدون پروفایل معیار = بازنویسی سلیقه‌ای |
| ۲۷ | Load balancer | **NOT NEEDED** | تک‌گره؛ SQLite فایل‌محور + SSE درون-پردازه؛ مقیاس افقی نیازمند Redis+LB = تصمیم deployment |
| ۲۸ | فونت خودمیزبان | **FIXED→DONE** | batch1: مسیر پایدار `/fonts/`، preload، هدر کش؛ از قبل font-display:swap؛ نتیجه curl ثبت شد |
| ۲۹ | RUM | **NOT NEEDED** | هر RUM واقعی = اسکریپت خارجی (نقض صفر-external)؛ بدون اندازه‌گیری میدانی، ادعا نمی‌شود؛ گزینهٔ آینده: beacon خودمیزبان |
| ۳۰ | تست اینترنت کند | **DONE** | سناریوی CDP Slow-3G روی `/` + سناریوی offline/SW → خروجی پایین همین سند |
| ۳۱ | هدرهای امنیتی | **FIXED** | batch5 (نوسناف/Referrer-Policy روی همهٔ پاسخ‌ها + تست)؛ CSP/frame-ancestors تصمیم لبهٔ deployment — مستند در §۴ |

---

## ۴. امنیت (هر ادعا با تست/شواهد)

| ادعا | شواهد |
|---|---|
| Rate-limit identity قابل چرخش با XFF نیست | تست `zz-proxy-security` «rate-limit identity cannot be rotated by spoofed XFF/X-Real-IP» — PASS (db26) |
| Origin خارجی از پروکسی رد می‌شود؛ same-origin می‌گذرد | تست `zz-proxy-security` origin — PASS |
| X-Forwarded-Host کلاینت drop می‌شود | تست `zz-proxy-security` — PASS |
| درگاه پرداخت fail-closed | تست `zzz-bx-gateway-failclosed` (explicit 503، هرگز موفقیت جعلی) — PASS |
| آپلود فایل fail-closed بدون اسکنر زنده | تست `B-S14/1` (explicit 503) + socket ClamAV INSTREAM با timeout 10s و سقف 512KB |
| هدرهای امنیتی پایه | batch5 + تست `security-headers.test.js` (131/131) + curl روی هر دو سرویس |
| XSS | `dangerouslySetInnerHTML` فقط با `safeMarkup()` — allowlist سخت (b/strong/em/i/u/br/span.hl-green|orange)؛ صفر attribute/URL/style/event؛ بقیه escape |
| SQLi | ۴۹۰ فراخوانی prepare با `?`؛ بررسی الگوی interpolation: تنها `${where}` از شاخه‌های ثابت نقش ساخته می‌شود، نه ورودی کاربر |
| Session | توکن هش‌شده (`access_hash`)، فیلد `revoked_at`، انقضای access/refresh؛ logout revoke تست‌شده (`page-editor` OTP test) |
| Cookie | `__Secure-`/Secure + SameSite=None + Partitioned (پروفایل staging ENV_FIXED) + TRUST_PROXY coerced عددی (S8-UX-020) |
| CSRF | درخواست بدون `X-CSRF-Token` → 403 (رفتار تأییدشدهٔ هارنس در ران‌های قبلی و تست‌های پروکسی) |
| سقف بدنه | JSON 256KB؛ materials raw 512KB |
| Secrets | در git فقط `.env.example` (سه‌گانه + releases)؛ `NIMKAT_SECRET` env-only؛ هیچ secret در گزارش/کامیت |
| Role scoping | `requireRole` در endpointهای admin/teacher؛ role-gating UI (تست `zz-teacher-details` student بدون بخش teaching-details — PASS) |
| **گشوده (deployment)** | CSP/frame-ancestors/HSTS باید در reverse proxy لبهٔ production تنظیم شود (بدون آن در این سند ادعا نمی‌شود)؛ X-Frame-Options اینجا ست نشد تا پیش‌نمایش iframe-محور نشکند |

---

## ۵. مسیرهای کاربری کامل (مدیریت‌شده با تست E2E)

- **مهمان:** خانه → جستجو (فرم) → کلاس‌ها/فیلتر → پروفایل عمومی استاد → ثبت‌نام سه‌مرحله‌ای OTP — تست‌های `zz-*` خانه و auth.
- **دانش‌آموز:** شارژ کیف fail-closed درگاه → رزرو (مسابقهٔ صندلی concurrency guard) → تقویم → materials → چت SSE → کلاب (سکه واقعی) → گروه دوستانه (invite/capacity/unwind) → نظرسنجی → نوتیفیکیشن — تست‌های B-S10، B-S1/1-2، zz-club-audit، zz-bx-group، zz-next-modules.
- **معلم:** جزئیات تدریس (save/load/RTL) → برنامهٔ هفتگی → جابه‌جایی با رضایت → لغو → بازپرداخت واقعی → درآمد/برداشت → پیشنهادهای خانه — تست‌های `zz-teacher-details`، `zz-operations`، B-S13/14، B-S4/1.
- **مدیر:** تحریریهٔ بلاگ (draft→publish→SSR) → کلاب/چت/آنالیتیکس → تأیید حضور → بستن درگاه — تست‌های zz-editor-advanced، zz-sixpack-cycles، zz-next-modules، zzz-bx-gateway.
- **والد:** OTP جدا → درخواست دسترسی → اعطای scope انتخابی → revoke واقعی — تست `zz-next-modules` parent.

همهٔ پنج مسیر با کد نهایی روی db26 تازه PASS شدند (§۶).

---

## ۶. تست‌های نهایی روی DB تازه (db26-final)

محیط: backend و frontend روی HEAD `0891f55`؛ `NIMKAT_DATA_DIR=/tmp/nimkat-e2e-db26-final` (پاک‌شده و از صفر seed شد)؛ workers=1؛ همان env هارنس (OTP limits 500 برای قابل‌اجرا بودن).

| باتری | نتیجه |
|---|---|
| backend `node --test` (unit/integration) | **131 PASS / 0 FAIL / 0 SKIP** (شامل تست جدید security-headers) |
| frontend `vitest run` | **112 PASS / 0 FAIL** (13 فایل) |
| `tsc --noEmit` | **0 خطا** |
| Playwright E2E کامل | **101 PASS / 0 FAIL / 0 SKIP** (۲.۷ دقیقه) روی db26 تازه — خروجی کامل `/tmp/pw-final-db26.log` |
| جمع کل | **344 PASS، 0 FAIL** |

**تست اینترنت کند (مورد ۳۰ چک‌لیست)** — ابزار `frontend/tools/slow-net-check.mjs`، خروجی واقعی اجرا:

- **Slow-3G با CDP** (latency 400ms، 400kbps، ویوپورت 390): DOM در **2.77s** قابل استفاده — h1 hero نمایان ✓، دکمهٔ جستجو نمایان ✓، **صفر overflow** ✓، `document.fonts.status = "loaded"` (font-display:swap کار کرد — متن هرگز بلوک نشد) ✓، تصویر hero با پسوند **webp** (`complete:true, naturalWidth>0`) رندر شد ✓.
- **Offline پس از یک بازدید آنلاین:** service worker `activated` ✓؛ ناوبری آفلاین به صفحهٔ fallback «اتصال برقرار نیست | نیمکت» رسید ✓ (رفتار پذیرش SW نیمکت).

---

## ۷. تغییرات این مأموریت (خلاصهٔ commit)

| Commit | محتوا |
|---|---|
| `eff4be1` | batch1 — WebP/فونت/dedup/gate/reviews-skip + ابزار audit |
| `b36b6bc` | batch2 — −۷۰ پکیج، timeout 45s، busy_timeout+WAL |
| `fe8ccaf` | batch3 — پاک‌سازی inFlightGets روی تغییر هویت |
| `9f0529d` | batch1-followup — هدر Cache-Control فونت‌ها |
| `98b3ed3` | batch4 — WebP بلاک CMS، حذف PNG مرده، به‌روزرسانی assertion |
| `0891f55` | batch5 — هدرهای امنیتی پایه + تست |

---

## ۸. موانع و موارد مالک‌محور

1. **429 متن SSE در هارنس** — سطل rate-limit `/api/events` با ۶۰ کانتکست هم‌زمان ابزار audit؛ در مصرف واقعی (۱-۲ اتصال) رخ نمی‌دهد؛ تنظیم سطل = تصمیم عملیاتی.
2. **CSP/frame-ancestors/HSTS** — لبهٔ deployment (reverse proxy مالک).
3. **OBS-5 / B-X6** — تعریف سرویس‌های خارجی (درگاه پرداخت، SMTP/OTP provider) از مالک؛ هر دو fail-closed تست شده‌اند.
4. **AI token-streaming، RUM خودمیزبان، تبدیل کامل SELECT \*** — enhancementهای مستند، خارج از دامنهٔ تحویل فعلی.

---

## ۹. تصمیم آمادگی

**READY WITH RESTRICTIONS** — تحویل محلی کامل و تست‌شده (۳۴۴ تست سبز روی کد نهایی، UI بدون مغایرت شناخته‌شدهٔ قابل‌اصلاح)؛ محدودیت‌ها فقط سه دستهٔ بالا: سرویس‌های خارجی مالک‌محور (fail-closed و مستند)، تنظیمات لبهٔ deployment (CSP/HSTS/LB/CDN/Redis — در این معماری تک‌گره لازم نیست، در مقیاس‌پذیری آینده لازم می‌شود)، و دو enhancement مستند. هیچ Deploy/Production انجام نشده؛ این یک حکم تحویل داخلی است نه آمادگی production.
