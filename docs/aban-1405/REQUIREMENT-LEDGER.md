# Requirement Ledger — سند «نظرات، ایرادات و پیشنهادهای اصلاحی نیمکت (نسخه دمو) ـ ۲۰ آبان ۱۴۰۵» + الحاقیه‌ها

**مرجع الزام‌آور:** متن سند اصلی (به‌محض ارائهٔ فایل متنی مالک، عیناً به این پوشه پیوست می‌شود؛ تا آن زمان ستون «الزام» از متن بندبه‌بندِ دستور مالک در نشست نقل شده است).
**قواعد:** هیچ موردی صرفاً با وجود صفحه/دکمه DONE نمی‌شود؛ معیار = UI + Backend + DB + مجوزها + اعتبارسنجی + گردش‌کار واقعی + تست پذیرش.
**وضعیت‌ها:** `DONE (تست‌شده)` · `PRE-EVIDENCE (کد موجود، ممیزی A لازم)` · `IN-PROGRESS` · `PENDING AUDIT` · `BLOCKED-EXTERNAL`

## بخش الف — الحاقیه‌های رسمی

| ID | الزام | محل پیاده‌سازی | وضعیت | شواهد و تست پذیرش |
|---|---|---|---|---|
| **D1** | الحاقیهٔ پروفایل استاد: پنج متن راهنمای «اطلاعات تکمیلی تدریس» به‌صورت Placeholder کم‌رنگ در پنل استاد ← پروفایل؛ عدم ذخیرهٔ متن راهنما؛ محو با تایپ؛ حفظ اطلاعات قبلی استادها؛ RTL و واکنش‌گرا؛ تست ذخیره/بازیابی هر پنج فیلد | بک‌اند: `backend/src/modules/scheduling/onboarding.js` (جدول رمزنگاری‌شدهٔ `teacher_teaching_details` + `GET/PUT /api/teacher/teaching-details` + prefill از پروندهٔ تأییدشده) · فرانت: `frontend/src/views/panel/ProfileSettings.jsx` (بخش جدید) + route جدید `frontend/src/app/(teacher)/teacher/profile/page.tsx` + لینک ناوبری `PanelLayout.jsx` (TEACHER_NAV → `/teacher/profile`) | **DONE (تست‌شده)** | بک‌اند `backend/tests/teacher-teaching-details.test.js` ۴/۴ (placeholder فقط متادیتا/هرگز ذخیره نمی‌شود؛ round-trip هر پنج فیلد؛ full-replace؛ اعتبارسنجی و مجوزها 401/403؛ حفظ مقادیر قبلی از submission) — کل سوئیت **130/130**. E2E `frontend/tests/e2e/zz-teacher-details.spec.ts` ۲/۲ **دو ران متوالی** (نمایش placeholder کم‌رنگ‌تر از متن، RTL، ذخیره→reload→بازیابی، role-gating دانش‌آموز، re-run-safe). ران مرجع کامل E2E **62/62 روی DB تازهٔ یک‌بارمصرف (1.8m)**؛ vitest 112/112؛ tsc 0؛ build موفق |

## بخش ب — بخش اول سند اصلی: UI و طراحی بصری (وضعیت اولیه — ممیزی بندبه‌بند در جریان)

| ID | الزام | وضعیت اولیه (با شواهد فعلی) | گام بعدی |
|---|---|---|---|
| B-A1 | بازطراحی هدر و بخش ابتدایی صفحه اصلی | **DONE (تست‌شده)** — ممیزی هفت‌معیاری (۲۰۲۶-۱۲-۰۶): **(۱) UI:** هدر با برند/ناوبری حالت‌دار/جستجوی زنده/کیف‌پول/CTA استاد/ناوبری موبایل radix (`frontend/src/components/Header.jsx`، `components/ui/twenty-first/navigation.jsx`)؛ hero با تصاویر، quick-links و بلوک ویدیو (`views/Home.jsx:347,409`)؛ RTL ✓، بدون سرریز افقی در 320/768/1280/1440. **(۲) Backend:** `/api/search/suggestions` عمومی (`server.js:292`)، `/api/wallet` احرازشده (`payments/index.js:180`)، `/api/classes` از پراکسی. **(۳) DB:** نتایج واقعی از جدول classes (پاسخ «فیزیک»: subject با ۵ کلاس + کلاس واقعی با استاد/قیمت). **(۴) مجوزها:** wallet نقش‌دار، لینک‌های نقش‌آگاه (teacher/panel/admin/parent)، پنل ادمین لینک ویرایشگر. **(۵) گردش‌کار واقعی:** مهمان ← جستجوی زنده ← انتخاب گزینه ← ناوبری به `/classes?subject=فیزیک` (E2E کامل). **(۶) تست پذیرش:** `frontend/tests/e2e/zz-ba1-header-hero.spec.ts` **۵/۵ × دو ران متوالی** (re-run-safe) + ران مرجع کامل **67/67 روی DB تازهٔ یک‌بارمصرف db12 (1.9m)** + sweep عرض hero موجود (`login-search-regression.spec.ts` × ۵ عرض). **(۷) UX:** حالت‌های loading/error/retry کیف‌پول، empty/error جستجو، sheet موبایل با بستن، skip-link با هدف واقعی. **نکات responsive مستند:** hero-visual عمداً در ≤768 مخفی (`global.css:1176`)، CTA استاد در ≤768 مخفی (`responsive.css:183`)، input جستجو با `role=combobox` (a11y صحیح). تغییر کد محصول در ممیزی لازم نشد (بازطراحی در چرخه‌های قبلی: `53fdc4c`، `1cdf6ae`، `a78ebec`) — صفر regression. **تاریخچه:** PRE-EVIDENCE → **DONE (تست‌شده)** |
| B-A2 | پویایی و موشن‌گرافیک | **DONE (تست‌شده)** — ممیزی هفت‌معیاری (۲۰۲۶-۱۲-۰۶): **ممیزی ساختاری:** نقاط موشن شناسایی‌شده: ۱۱ keyframe (`nk-shimmer/sheet/menu/fade/spin/pulse-dot/msg-enter/404-*`/`support-pulse`/`student-ring`) + ۵۰ transition در interactions.css + ۳۱ در global.css + موشن JS واقعی (`PageTransition.jsx` ناوبری 180ms، `PageRenderer.jsx` reveal یک‌بارمصرف scroll با IntersectionObserver) + sheet/فهرست موبایل + spinner دکمه‌ها (`nk-btn-spinner` در design-system و ۵ نما) + skeleton ها + کاروسل‌ها؛ **صفر** inline transition/animation در JSX (هیچ bypassی از سیستم مرکزی)؛ **صفر** تکرار keyframe؛ **صفر** انیمیشن روی width/height/top/left/margin (فقط skip-link `top` — a11y)؛ `!important` فقط در بلاک reduced-motion. **یافته‌های جانبی (بدون تغییر — نیازمند تصمیم مالک):** ① DesktopNavigation مگامنو (`nk-menu-enter`) export شده ولی در Header رندر نمی‌شود (کد مرده) — به B-A7/تصمیم مالک موکول؛ ② `student-ring-spin` حلقهٔ دائمی تزئینی (7.5/9s) — عنصر هویتی، reduced-motion-safe؛ ③ تست‌های وابسته به سطل (rate-limit/تخفیف) در ران دوم روی «همان» DB مصرفی سبز نمی‌شوند — محدودیت مستند نه رگرسیون. **تست پذیرش:** `frontend/tests/e2e/zz-ba2-motion.spec.ts` — **۸/۸ × چهار ران متوالی**: A-reduced (content opacity=1، ring=none، scroll-behavior=auto، صفر انیمیشن طولانی، جستجوی زنده سالم، sheet بدون انیمیشن/بدون overlay باقی‌مانده)، B-normal (ring در حال اجرا، smooth-scroll، sheet با `nk-sheet-enter`، پایان مسیر opacity=1)، C-دکمه (disabled واقعی، focus-visible outline، hover transform، درخواست OTP دقیقاً یک‌بار)، D-کارت (transform بدون resize/reflow، lift<8px)، E-dropdown (Escape، باز/بستهٔ تمیز)، F-پویش 320/390/768/1440 بدون سرریز، G-ثبات (صفر console.error/pageerror/5xx + CLS<0.1). **رگرسیون:** backend **130/130**، vitest **112/112**، tsc **0**، build ✓، ران مرجع کامل **75/75 روی DB تازهٔ db13 و دوباره 75/75 روی db14 تازه**؛ ران دوم روی همان db13: 73/75 (هر دو = اثر مستند DB مصرف‌شده). تغییر کد محصول: صفر (سیستم موشن سالم بود) — صرفاً تست + مستندسازی. **تاریخچه:** PRE-EVIDENCE → **DONE (تست‌شده)** |
| B-A3 | واکنش حرکتی دکمه‌ها و عناصر تعاملی | PRE-EVIDENCE — همان interactions.css | ممیزی A |
| B-A4 | عمق بصری کارت‌ها و باکس‌ها | PRE-EVIDENCE — design-system.jsx + p-card ها | ممیزی A |
| B-A5 | تفکیک بصری بخش‌ها | PRE-EVIDENCE | ممیزی A |
| B-A6 | طراحی تصویری مدال‌ها با هویت خرگوش نیمکت | PRE-EVIDENCE — مدال‌های متنی در `club/defaults.js`؛ آواتارهای preset در `frontend/src/utils/avatars.js` | ممیزی A + طراحی تصویری در صورت نبود |
| B-A7 | اصلاح و یکپارچه‌سازی آیکون‌ها | PRE-EVIDENCE — `frontend/src/components/icons.jsx` متمرکز (IconMedal از `793811c`) | ممیزی A: پوشش تک‌تک صفحات |
| B-A8 | ارتقای صفحهٔ اصلی: گپ عمومی در خانه، **نقشهٔ ایران و پراکندگی جغرافیایی اساتید**، اسلایدر نظرات، بنر معرفی استاد، ماسکات خرگوش | **PARTIAL** — intro-video (`b965777`) و بلوک‌های خانه موجود؛ گپ عمومی در خانه/پیشنهاد استاد/اسلایدر نظرات/بنر رزرو/ماسکات اختصاصی/نقشهٔ ایران: **در ممیزی جنایی هیچ اثری از نقشهٔ جغرافیایی در مخزن نبود** | پیاده‌سازی به‌تفکیک: نقشهٔ ایران (بدون سرویس خارجی — SVG داخلی)، اسلایدر نظرات، بنرها، ماسکات؛ ممیزی A هر یک |

## بخش ج — بخش دوم سند اصلی: اصلاحات ساختاری و عملکردی

| ID | الزام | وضعیت اولیه | گام بعدی |
|---|---|---|---|
| B-S1 | فرآیند رزرو: تفکیک خصوصی/دوستانه/گروهی، رزرو مستقیم خصوصی، همراهان دوستانه با هزینهٔ متناسب، دورهٔ گروهی با صندلی، تقویم آزاد استاد | PRE-EVIDENCE — `classKinds` سه‌گانه در onboarding، `scheduling/` (lifecycle، occurrences، booking_occurrences)، `friendly` (پرداخت مستقل دوستانه با تخفیف‌های نفر دوم تا پنجم در settings)، ظرفیت/صندلی در جدول classes | ممیزی A + تکمیل شکاف‌ها؛ تست E2E رزرو هر سه نوع |
| B-S2 | معرفی استادان و هویت حرفه‌ای | PRE-EVIDENCE — `/teachers/[id]` عمومی + پروندهٔ ۱۲مرحله‌ای | ممیزی A |
| B-S3 | منوی موبایل و Bottom Navigation | PRE-EVIDENCE — منوی موبایل (`a78ebec` mobile menu font)؛ Bottom Navigation اختصاصی: اثر صریح یافت نشد | ممیزی A + پیاده‌سازی در صورت نبود |
| B-S4 | پیشنهاد استادان: سه برتر + سه سفارشی | PENDING AUDIT — موتور امتیازدهی کلاب موجود | ممیزی A |
| B-S5 | گپ عمومی همهٔ کاربران + تأیید و واکنش پیام‌ها | PRE-EVIDENCE — `chat/` کامل (rooms، moderation، reports، invitations؛ community در boot) | ممیزی A: واکنش‌ها/تأیید |
| B-S6 | اصلاح پروفایل و ثبت‌نام استاد و شاگرد | PRE-EVIDENCE — ProfileSettings کامل + onboarding ۱۲مرحله‌ای + D1 تازه | ممیزی A |
| B-S7 | تقویم کاری استاد متصل به رزرو | PRE-EVIDENCE — `/teacher/calendar` + occurrences + تداخل‌سنجی | ممیزی A: اتصال واقعی |
| B-S8 | کد معرف و دعوت | PRE-EVIDENCE — affiliate در earnings (`affiliate:` accounts، referral مأموریت `referral.registered`) | ممیزی A |
| B-S9 | لیگ نیمکت: رتبه‌بندی هفتگی/ماهانه و برترین‌ها | PRE-EVIDENCE — `/club/league?period=` در Club.jsx؛ **پیش‌فرض `leaderboardEnabled:false` در `club/defaults.js:60`** | ممیزی A + تصمیم پیش‌فرض/فعال‌سازی |
| B-S10 | لغو کلاس و تأیید مجدد | PRE-EVIDENCE — lifecycle لغو در scheduling | ممیزی A |
| B-S11 | کد کشور در ثبت شماره | PRE-EVIDENCE قوی — فیلد «کد کشور (ISO)» در ProfileSettings (country، پیش‌فرض IR) | ممیزی A: اعتبارسنجی سمت سرور |
| B-S12 | «چرا نیمکت؟» متنی + ویدئویی | PRE-EVIDENCE — Home blocks + intro-video | ممیزی A |
| B-S13 | تکمیل درآمد و برداشت استاد | PRE-EVIDENCE قوی — `commerce/earnings.js` (withdrawal_requests، ژورنال مالی، IBAN رمزنگاری‌شده، idempotency، admin view) | ممیزی A + تست پذیرش گردش کامل |
| B-S14 | تکمیل بارگذاری منابع آموزشی استاد | PRE-EVIDENCE — `Materials.jsx` + ماژول materials (بدون ClamAV → 503 fail-closed؛ smoke‌شده) | ممیزی A + مسیر عملیاتی ClamAV مستند |

## بخش د — بخش سوم سند اصلی: موارد غیرقابل بررسی در دمو

| ID | الزام | وضعیت اولیه | گام بعدی |
|---|---|---|---|
| B-X1 | پنل مدیریت | PRE-EVIDENCE — ADMIN_NAV + ClubAdmin/TeachingAdmin + admin APIs | ممیزی A |
| B-X2 | دریافت لینک ورود به کلاس | PENDING AUDIT — classroom provider (skyroom) در settings، پیش‌فرض خاموش | ممیزی A + Adapter/مستندسازی وابستگی |
| B-X3 | نظرسنجی پس از کلاس | PRE-EVIDENCE — surveys در ClubAdmin | ممیزی A |
| B-X4 | اعلان‌های کلاس و فعالیت | PRE-EVIDENCE — notifications + events/SSE | ممیزی A |
| B-X5 | سیستم لغو کلاس | PRE-EVIDENCE — lifecycle | ممیزی A |
| B-X6 | عملکرد درگاه پرداخت | **BLOCKED-EXTERNAL** — payments module + zarinpal adapter، پیش‌فرض sandbox/disabled؛ اتصال واقعی ممنوع بدون مجوز | Adapter آماده + مستندسازی + تست sandbox در صورت مجوز |
| B-X7 | کد معرف و دعوت | = B-S8 | — |
| B-X8 | فرآیندهای چت | PRE-EVIDENCE — chat کامل | ممیزی A |
| B-X9 | گزارش تحصیلی | PRE-EVIDENCE — AcademicReport (فیکس DsKpiCard) | ممیزی A |
| B-X10 | گردونه شانس | PRE-EVIDENCE — spin در club (spinWeight، شانس طلایی) | ممیزی A |
| B-X11 | دریافت و مصرف سکه | PRE-EVIDENCE — wallet_tx، shop، rewards | ممیزی A |
| B-X12 | ارتقای سطح و مسیر رشد | PRE-EVIDENCE — levels در club defaults | ممیزی A |
| B-X13 | مدال‌ها و افتخارات | PRE-EVIDENCE — medals + icon fix `793811c` | ممیزی A |
| B-X14 | سایر قابلیت‌های کلاب | PRE-EVIDENCE — Club.jsx کامل | ممیزی A |

**ثبت‌نکتهٔ فرآیندی:** وضعیت‌های `PRE-EVIDENCE` به‌معنای «کد موجود اما هنوز ممیزی کامل بندبه‌بند با معیار §۴ دستور نشده» است؛ هر مورد پس از ممیزی/تکمیل/تست، به `DONE (تست‌شده)` با کامیت ارتقا می‌یابد. هیچ موردی از فهرست حذف نمی‌شود.
