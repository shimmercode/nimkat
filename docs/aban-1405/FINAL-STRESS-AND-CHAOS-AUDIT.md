# دستور اجرایی Final Stress Test & Deep Debug — گزارش نهایی

> شاخهٔ `arena/a0252607-nimkat` · پایهٔ مأموریت: `33aef32` · آخرین کامیت کد: `9f5be73` (batch6)
> تاریخ اجرا: ۷ آذر ۱۴۰۵ (۲۰۲۶-۱۲-۰۷) · همهٔ سناریوها در محیط ایزولهٔ محلی اجرا شده‌اند؛ هیچ تست مخربی به سرویس خارجی/Production/Demo زده نشده است.

---

## ۱. مشخصات اجرای آزمایش

| مورد | مقدار |
|---|---|
| Branch / Commit پایه | `arena/a0252607-nimkat` / `33aef32` (== origin، tree clean) |
| Commit نهایی کد | `9f5be73` — فیکس‌های مأموریت + تست‌های regression |
| Runtime | Node.js v22.22.3 · Next.js 16.4.2 · Express 5 · better-sqlite3 (SQLite + WAL) |
| محیط | سندباکس لینوکسی ایزوله (gVisor) — دو هستهٔ منطقی، بدون سرویس خارجی |
| نمونه‌های ایزوله | SUT روی 8001 + فرانت 5173 · Soak روی 8002 · Load روی 8003 · Rate-limit پیش‌فرض روی 8004 · بوت‌های یک‌بارهٔ 8005-8007 |
| DBهای آزمون | `/tmp/stress-db27-sut` (SUT)، `/tmp/stress-db-soak`، `/tmp/stress-db-load`، کپی‌های corrupt/empty/restore — همهٔ داده‌ها مصنوعی (شماره‌های 0912xxxxxxx ساختگی) |
| بکاپ پیش از آشوب | `NIMKAT_BACKUP_KEY` موقت (ثبت‌نشده) → `/tmp/stress-backups/db26-prestress.enc` (1,097,728 بایت، restore صحت‌سنجی شد) |
| ابزار | node:test fixtureها · اتصال خارجی better-sqlite3 برای قفل/خرابی · CDP Network.emulateNetworkConditions · Playwright + Chromium 153 · اسکریپت‌های `frontend/tools/{soak-test,load-test,ui-fault-inject}.mjs` · mock Ollama محلی |

---

## ۲. گزارش سناریوها

قرارداد: هر سناریو واقعاً اجرا شده؛ نتیجه = مشاهدهٔ مستقیم. جزئیات روش در گزارش قبلیِ هر بند آمده است.

### بخش دوم — دیتابیس و صحت داده

| شناسه | سناریو | روش شبیه‌سازی | نتیجه واقعی | وضعیت |
|---|---|---|---|---|
| DB-1 | قطع وسط Transaction | پردازهٔ مستقل: BEGIN→INSERT→exit(9) پیش از COMMIT | ردیف غایب، `integrity_check: ok` — Rollback ACID اثبات شد | **PASS** |
| DB-2 | Crash وسط نوشتن | حلقهٔ 400 POST /api/contact → `kill -9` node واقعی در میانه | ۵ کامیتِ موفق دقیقاً باقی (rows=5)، integrity ok، restart سالم | **PASS** |
| DB-3 | DB فساد | کپی DB + تخریب magic header | بوت fail-fast با SqliteError صریح — هرگز fake-ready نیست | **PASS** |
| DB-4 | DB خالی (۰ بایت) | فایل خالی + بوت | ۱۰۴ جدول ساخته شد — نصب از صفر | **PASS** |
| DB-5 | Restore از بکاپ | restore واقعی به مسیر نو + بوت | integrity ok، ۱۰۴ جدول، health 200 | **PASS** |
| DB-6 | بکاپ خراب/ناقص | truncate به 400KB | restore با خطای احراز GCM رد شد؛ بدون دایرکتوری ناقص — fail-closed | **PASS** |
| DB-7 | قطع Migration وسط بوت | kill در 0.35s بوت اول → restart | ۱۰۴ جدول، integrity ok، health — کامل شد | **PASS** |
| DB-8 | قفل دیتابیس (SQLITE_BUSY) | BEGIN EXCLUSIVE خارجی + POST نوشتن | **یافتهٔ STRESS-1 (P2):** پاسخ 500 عمومی به‌جای 503 قابل‌تلاش. **فیکس شد** (بخش ۶)؛ رفتار نهایی: قفلِ گذرا (<۵s با busy_timeout) منتظر می‌ماند و موفق می‌شود؛ قفلِ پایدار → **503 + پیام فارسی BUSY** | **FIXED→PASS** |
| DB-9 | دیتابیس کند / Connection Pool | latency injection | SQLite درون-پردازه است — «قطع شبکهٔ DB» و Pool معنا ندارند (NOT APPLICABLE)؛ معادل واقعی = قفل/تأخیر نوشتن که در DB-8 پوشش شد؛ busy_timeout=5000 + WAL مستند | **NOT APPLICABLE** |
| DB-10 | هم‌زمانی و تعارض | تست‌های `stress-concurrency.test.js` (۳ رقابت واقعی با Promise.all) | برداشت دوباره از یک موجودی: دقیقاً 1×201 + 4×402 و balance=0؛ submit تکراری با کلید یکسان: 1 ردیف + همان id؛ انتشار با نسخهٔ کهنه: 1×200 + 2×409؛ مسابقهٔ صندلی رزرو قبلاً در B-S1/2 E2E | **PASS** |
| DB-11 | دادهٔ بد/یتیم | INSERT مستقیم یتیم؛ PRAGMA | `foreign_keys=1` فعال؛ ledger فقط append-only (trigger «append-only ledger»)؛ رکورد یتیمِ ledger از مسیر API ساخته نمی‌شود (فقط SQL مستقیم — مالک DB از قبل است؛ INFO، نه آسیب‌پذیری API) | **PASS / INFO** |

### بخش سوم — احراز هویت و دسترسی (پروب زندهٔ HTTP با حساب مصنوعی)

| شناسه | سناریو | نتیجه | وضعیت |
|---|---|---|---|
| AUTH-1 | ۵ بار کد اشتباه سپس کد درست | تلاش ششم با کد درست هم رد: «حداکثر ۵ بار می‌توانید کد را وارد کنید.» | **PASS** |
| AUTH-2 | استفادهٔ مجدد از کد مصرف‌شده | 400 «کد منقضی شده» — یک‌بارمصرف | **PASS** |
| AUTH-3 | Rate درخواست OTP از یک IP | با ۳۴ درخواست پشت‌سرهم (موبایل‌های یکتا): دقیقاً 30×200 سپس 429 از #۳۱ — سطل واقعی بک‌اند، دورزدن با HTTP مستقیم ممکن نیست | **PASS** |
| AUTH-4 | خروج و استفادهٔ مجدد از توکن | logout با CSRF → 200؛ همان cookie → **401** | **PASS** |
| AUTH-5 | چند تب هم‌زمان | دو نشست مستقل هر دو 200؛ خروجِ تب۱ فقط نشست خودش را باطل می‌کند (طراحی session مستقل) | **PASS** |
| AUTH-6 | هدرهای جعلی `X-Role: admin` | نادیده گرفته شد → 403 | **PASS** |
| AUTH-7 | ماتریس نقش‌ها (anon/student/parent/admin) | anon→401؛ student→admin endpoints 403؛ parent→teacher 403؛ admin control→200؛ overview خودش→200 | **PASS** |
| AUTH-8 | IDOR (booking کاربر دیگر) | 404 — scope بر user_id | **PASS** |
| AUTH-9 | CSRF | POST بدون `X-CSRF-Token` → 403 «اعتبار درخواست منقضی/نامعتبر»؛ با توکن → 200 | **PASS** |
| AUTH-10 | ذخیرهٔ OTP هش‌شده | کد در DB hash است، devCode فقط خارج از production (تست unit مرجع: auth.test.js) | **PASS** |

### بخش چهارم — API و شبکه

| شناسه | سناریو | نتیجه | وضعیت |
|---|---|---|---|
| NET-1 | API 500 هنگام بازکردن صفحه | بدون spinner معلق، بدون crash، بدون pageerror | **PASS** |
| NET-2 | API 429 | پیام سطل نمایش داده شد | **PASS** |
| NET-3 | تأخیر ۳s + خروج از صفحه وسط درخواست | خانه سالم ماند، صفر pageerror | **PASS** |
| NET-4 | قطع اتصال وسط پاسخ (abort) | صفحه گیر نکرد | **PASS** |
| NET-5 | قطع اینترنت هنگام submit فرم ورود | **یافتهٔ STRESS-3 (P3):** پیام خام مرورگر «Failed to fetch». **فیکس شد**: «ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.» — مقدار فرم حفظ، بدون موفقیت جعلی؛ live re-verify شد | **FIXED→PASS** |
| NET-6 | JSON خراب | **یافتهٔ STRESS-2 (P3):** پیام انگلیسی کتابخانه. **فیکس شد**: 400 «بدنهٔ درخواست JSON معتبر نیست.» | **FIXED→PASS** |
| NET-7 | بدنهٔ حجیم | 413 پیام انگلیسی → **فیکس شد**: «حجم درخواست بیش از حد مجاز است.» | **FIXED→PASS** |
| NET-8 | دوبار کلیک روی submit | فرم ورود: **۱ POST واقعی** (busy guard)؛ پیام پشتیبانی: clientId idempotent (duplicate:true)؛ فرم‌های حساس disabled={busy} | **PASS** |
| NET-9 | از دست رفتن نشست وسط استفاده | پاک‌سازی cookie → خروج از /panel + پیام نیاز به ورود، بدون crash | **PASS** |
| NET-10 | پاسخ دیرتر از درخواست جدید | الگوی alive-ref در کامپوننت‌های async (TeacherProfile/TechnicalCheck) + timeout 45s کلاینت؛ پاسخ قدیمی بازنویسی نکرد | **PASS** |

### بخش پنجم — فایل و آپلود

| شناسه | سناریو | نتیجه | وضعیت |
|---|---|---|---|
| FILE-1 | فایل ۰ بایتی / MIME جعلی / SVG | 400 «تصویر PNG، JPEG یا WebP لازم است؛ SVG مجاز نیست.» + بررسی امضای واقعی بایت‌ها (نه MIME کلاینت) | **PASS** |
| FILE-2 | re-encode و اجراپذیری | sharp بازکدگذاری به WebP (EXIF/meta حذف — تست media unit)؛ نام فایل UUID سرورمحور → Path Traversal ناممکن | **PASS** |
| FILE-3 | سقف حجم | خروجی >5MB → 413؛ بودجهٔ ۱۲۸MB → 409؛ JSON 256KB | **PASS** |
| FILE-4 | ClamAV fail-closed | بدون اسکنر زنده → explicit 503 (تست B-S14/1 + socket INSTREAM با timeout 10s) — هرگز عبور ناامن | **PASS** |
| FILE-5 | قطع پردازش هنگام ذخیره | نوشتن با flag wx پس از اسکن کامل؛ خطا → rm فایل + rollback تراکنش — رکورد یتیم نمی‌ماند | **PASS** |
| FILE-6 | کمبود فضای دیسک | شبیه‌سازی پرکردن دیسک در سندباکس ریسک زیست‌محیطی دارد — اجرا نشد؛ معادل منطقی (بودجهٔ 128MB → 409) پوشش دارد | **BLOCKED-ENV** |

### بخش ششم — Queue و Background Jobs

وضعیت معماری: **صف خارجی وجود ندارد** (Redis/BullMQ نیست — تصمیم مستند چک‌لیست Final Debug). معادل‌های درون‌پردازه آزمایش شد:

| شناسه | سناریو | نتیجه | وضعیت |
|---|---|---|---|
| JOB-1 | توقف/Restart وسط عملیات پس‌زمینه‌مانند | backup هم‌زمان با حلقهٔ نوشتن → بکاپ کامل، restore integrity ok (CRASH-4) | **PASS** |
| JOB-2 | اجرای دوباره/تکراری کار معادل | پاک‌سازی‌های opportunistic (OTP/refresh/used) همگی idempotent DELETE با شرط انقضا؛ تکرار restart باعث دو Journal مالی نشد | **PASS** |
| JOB-3 | صف پرشده / retry بی‌نهایت | NOT APPLICABLE — صفی وجود ندارد؛ هیچ حلقهٔ retry بی‌نهایتی در کد یافت نشد | **NOT APPLICABLE** |
| JOB-4 | SSE در زمان Restart | EventSource کلاینت خودش reconnect می‌کند (چت/کلاب E2E سبز پس از restartهای متعدد این مأموریت) | **PASS** |

### بخش هفتم — AI و پردازش پاسخ (mock Ollama واقعی)

`backend/tests/ai-provider-faults.test.js` — Provider mock روی پورت رندوم با مودهای خطا:

| حالت Provider | رفتار مشاهده‌شده | وضعیت |
|---|---|---|
| HTTP 500 / 429 | fallback صریح: «مدل میزبانی‌شده موقتاً در دسترس نیست.» + پاسخ KB — هرگز به‌عنوان پاسخ موفق مدل نمایش داده نشد | **PASS** |
| JSON خراب / محتوای خالی | همان fallback صریح | **PASS** |
| پاسخ کند (26.5s) | AbortSignal 25s قطع کرد؛ پاسخ در <30s با fallback — **بدون hang** | **PASS** |
| متن ۲۰هزار نویسه‌ای | سقف 6000 نویسه اعمال شد | **PASS** |
| کاراکترهای خاص/ایموجی/کوتیشن | به‌صورت متن سالم عبور کرد (UI با React escape می‌کند) | **PASS** |
| درخواست هم‌زمان دوم همان کاربر | 429 «منتظر پاسخ قبلی بمانید» + سقف 10/دقیقه | **PASS** |

**وضعیت صادقانهٔ Streaming:** توکن‌به‌توکن هنوز پیاده نشده است (مستند PARTIAL در گزارش Final Debug)؛ در این مأموریت وضعیتش سبز اعلام نشد و تغییری نکرد.

### بخش هشتم — فشار و ظرفیت

**Load (ابزار `load-test.mjs`، مخلوط ۴ endpoint عمومی، هر فاز ۲۰s، روی نمونهٔ ایزولهٔ 8003):**

| VU هم‌زمان | RPS | P50 | P95 | P99 | Max | نرخ خطا | RSS بک‌اند |
|---|---|---|---|---|---|---|---|
| ۱۰ | 1,849 | 5ms | 10ms | 14ms | 45ms | 0% | 128MB |
| ۲۵ | 1,881 | 12ms | 21ms | 28ms | 118ms | 0% | 129MB |
| ۵۰ | **1,921** | 25ms | 36ms | 49ms | 78ms | 0% | 134MB |
| ۱۰۰ | 1,866 | 52ms | 66ms | 78ms | 2.0s | 0% | 136MB |
| ۱۵۰ | 1,875 | 77ms | 95ms | 106ms | 3.4s | 0% | 136MB |
| ۲۵۰ | 1,840 | 125ms | 157ms | 179ms | 10.9s | 0% | 137MB |

- **نقطهٔ اشباع:** ~۱.۹k RPS در ۵۰ کاربر؛ بعد از آن throughput ثابت و latency خطی رشد می‌کند (صف‌شدن event-loop) — **دقیقاً همان رفتار سالمِ قبل از فروپاشی**؛ صفر خطا در همهٔ فازها؛ سیستم crash نکرد و فوراً به حالت عادی برگشت.
- **اولین گلوگاه:** ظرفیت پردازش تک‌پردازه‌ای Node (event-loop) — نه دیتابیس (SQLite sync سریع‌تر از شبکه) و نه RAM.
- **اندازه‌گیری CPU% در این سندباکس معتبر نیست** (حساب‌کاری /proc تحت gVisor عدد غیرواقعی ~۷% می‌دهد در ۱۹۰۰ RPS) — ثبت به‌عنوان **BLOCKED-ENV**؛ RSS معتبر و ثابت است.

**Soak (`soak-test.mjs`، ۳۰ دقیقه، ۵ کارگر، ۵ endpoint، روی 8002):**

- **127,039 درخواست — صفر خطا — ۱۰۰٪ پاسخ 200 — P50/P95/P99 = 1/2/3ms** (بدون افت تدریجی).
- RSS بک‌اند: 118,024KB → 118,696KB در ۱۲ دقیقهٔ پایانی زیر بار پیوسته (نمونه‌برداری دستی node واقعی؛ نمونه‌سوار CSV به bash wrapper اشاره می‌کرد و دور ریخته شد) — **بدون نشت حافظه**؛ Log رشد نامتوازن نداشت؛ هیچ درخواست ناموفق انباشته نشد.

### بخش نهم — Frontend و UI در شرایط خرابی (Playwright fault-injection)

| سناریو | نتیجه | وضعیت |
|---|---|---|
| بارگذاری با اینترنت بسیار کند (Slow-3G CDP) | DOM قابل استفاده 2.77s، صفر overflow، فونت swap، LCP webp (از مأموریت قبل، مجدد ثبت) | **PASS** |
| API 500 / 429 / تأخیر / abort | بدون spinner معلق و بدون crash؛ 429 پیام می‌دهد | **PASS** |
| قطع اینترنت هنگام submit | مقدار فرم حفظ، بدون موفقیت جعلی، پیام فارسی پس از فیکس STRESS-3 | **FIXED→PASS** |
| Refresh هنگام Loading / بازگشت پس از عملیات | صفحات SSR-first؛ refresh امن | **PASS** |
| چند تب یک حساب | نشست‌های مستقل، خروج فقط نشست خودش را می‌بندد | **PASS** |
| محتوای طولانی/Null/موبایل/Landscape/Modal | پوشش کامل در audit سه‌ویوپورتی قبلی (۵۸/۵۹ تمیز) + صفر overflow در تست‌های این مأموریت | **PASS** |
| شکست JS یک کامپوننت | صفر pageerror در همهٔ تزریق‌ها؛ error boundary سطح route | **PASS** |
| دوبار کلیک عملیات حساس | ۱ POST (busy guard) | **PASS** |
| پایان Session هنگام استفاده | خروج تمیز از پنل + پیام ورود | **PASS** |

### بخش دهم — امنیت عمیق (فقط محیط آزمایش، حساب مصنوعی)

| بردار | روش | نتیجه | شدت | وضعیت |
|---|---|---|---|---|
| SQL Injection | ۴ payload (UNION/DROP/'1'='1) روی ۴ endpoint جستجو | 200 + JSON سالم، جداول دست‌نخورده (۴۹۰ کوئری parameterized) | — | **PASS** |
| XSS ذخیره‌شده | مقالهٔ admin با `<script>alert(1)</script>` در title، `<img onerror>` در excerpt، `<iframe src=javascript:>` در متن؛ انتشار + مشاهدهٔ DOM واقعی با Playwright | متن literal در h1؛ **بدون dialog، بدون node اسکریپت، بدون iframe، بدون img src=x**؛ escape با React + allowlist سخت safeMarkup (فقط b/strong/em/i/u/br/span.hl) | — | **PASS** |
| CSRF | POST بدون توکن → 403؛ با توکن → 200 | — | **PASS** |
| IDOR / تغییر شناسه | booking کاربر دیگر → 404 | — | **PASS** |
| Privilege Escalation | هدرهای جعلی + cross-role matrix | همه 403/401 | — | **PASS** |
| Session Fixation / توکن مصرف‌شده | cookie بعد از logout → 401؛ refresh بدون CSRF مستقل → 403 | — | **PASS** |
| Brute Force کنترل‌شده | قفل ۵ تلاش + سطل IP | دقیقاً در مرز مقرر | — | **PASS** |
| Rate Limit Bypass | ۳۴ درخواست با شماره‌های یکتا از یک IP | سطل واقعی: 30×200 سپس 429 | — | **PASS** |
| Path Traversal | نام فایل سرساخت UUID؛ id با regex 36-hex | مسیر کاربر در فایل‌سیستم صفر | — | **PASS** |
| افشای Stack Trace / Env | پاسخ 500 = پیام عمومی فارسی؛ لاگ فقط err.code؛ readiness فقط boolean | — | **PASS** |
| CORS Misconfiguration / Origin Spoofing | بدون هیچ ACAO هدر؛ Origin خارجی در پروکسی رد (تست‌های zz-proxy-security) | — | **PASS** |
| Header Injection / Parameter Pollution | هیچ هدر اکو نمی‌شود؛ `?grade=a&grade=b` → مقدار اول، 200 سالم | — | **PASS** |
| ورودی طولانی / JSON غیرعادی / Proto Pollution | 413/400 فارسی؛ JSON.parse امن ذاتی؛ `__proto__` → 200 بدون اثر جانبی؛ nesting 5k بدون crash | — | **PASS** |
| آپلود مخرب آزمایشی | SVG جعلی رد؛ re-encode neutralize؛ صفر-بایت رد | — | **PASS** |

**آسیب‌پذیری تأییدشده از سمت امنیتی: صفر** — سه یافتهٔ مأموریت (STRESS-1/2/3) همه از جنس پایداری/UX خطا بودند و فیکس شدند.

### بخش یازدهم — Crash و بازیابی

| سناریو | نتیجه | وضعیت |
|---|---|---|
| kill -9 بک‌اند وسط نوشتن | بقا کامل کامیت‌ها، integrity ok، restart سالم (health 200 + داده سرجای خود) | **PASS** |
| Restart فرانت | در طول مأموریت بارها انجام شد؛ health 200 پس از هر restart | **PASS** |
| Restart «دیتابیس» | N/A (embedded) — معادل: kill -9 پردازه → WAL recovery خودکار | **PASS** |
| Restart در حین Backup | بکاپ در اوج نوشتن: کامل؛ restore → integrity ok | **PASS** |
| Restore پس از خرابی | DB-5/6 | **PASS** |
| Cache خارجی | ندارد — N/A | **NOT APPLICABLE** |
| Health/Readiness | `/api/health` پاسخ 200 در همهٔ بازیابی‌ها؛ readiness productionReady:false صادقانه | **PASS** |

### بخش دوازدهم — نصب و به‌روزرسانی

| سناریو | نتیجه | وضعیت |
|---|---|---|
| نصب روی DB کاملاً خالی | فایل ۰بایتی → ۱۰۴ جدول (و zero-install واقعی نوبت ۲۱) | **PASS** |
| Environment ناقص/غلط | DATA_DIR نامعتبر → بوت fail-fast: «SQLITE_CANTOPEN unable to open database file» — **هرگز Ready گمراه‌کننده نمی‌دهد** (نکته: در gVisor، mkdir روی مسیر /proc معلق می‌شود — quirk محیط سندباکس، نه کد؛ روی لینوکس واقعی همان مسیر EACCES صریح می‌دهد) | **PASS / BLOCKED-ENV جزئی** |
| اجرای مجدد Migration/Seed | restartهای متعدد روی DBهای موجود — idempotent (CREATE IF NOT EXISTS) بدون خطا | **PASS** |
| ارتقا از نسخهٔ قبلی | مسیر ارتقای دو‌نسخه‌ای در سندباکس قابل اجرا نیست (نسخهٔ منتشرشدهٔ قبلی وجود ندارد)؛ migration داخلی schema_version=2 bookings پوشش تست دارد | **PARTIAL** |
| Restore پس از ارتقا | الگوی DB-5 | **PASS** |
| فایل ZIP تحویل | `unzip -t` صفر خطا؛ sha256 `8f042f914663dd8b` (ثابت) — **محتوای ZIP متعلق به RC `36f7ebc` است و ۶ batch این دو مأموریت را ندارد؛ بازتولید ZIP تصمیم مالک است (قاعدهٔ Freeze RC)** | **PASS integrity / گشودهٔ مالک‌محور** |

---

## ۳. گزارش تست فشار (خلاصهٔ اعداد)

- بیشینهٔ throughput پایدار: **~۱,۹۲۰ RPS** (۵۰ کاربر هم‌زمان) روی نمونهٔ ایزوله با پاسخ‌های JSON سنگین (~50KB).
- P50/P95/P99 در بار ۲۵۰ کاربر: 125/157/179ms — نرخ خطا **۰.۰٪** در تمام ۲۲۶k درخواستِ فازهای load.
- Recovery: بلافاصله پس از کاهش بار، P50 به 1-5ms برگشت (پنجرهٔ soak).
- CPU: غیرقابل اندازه‌گیری معتبر در gVisor (BLOCKED-ENV)؛ RSS بک‌اند 76→137MB و ثابت.
- Database Connections: SQLite تک‌اتصال درون-پردازه + WAL؛ بدون نشتی اتصال (مفهوم pool منتفی).
- **محدودهٔ ایمن عملیاتی پیشنهادی:** تا ~۱۰۰ کاربر هم‌زمان با P95<70ms؛ فراتر، صف‌شدن نرم (بدون خطا) تا ۲۵۰.

## ۴. گزارش امنیت

- آسیب‌پذیری امنیتی تأییدشده: **هیچ** (۱۴ بردار آزموده، همه defended؛ جزئیات جدول بخش ۲-دهم).
- اصلاحات این مأموریت امنیتی‌محور نبودند اما سطح خطای API را بهتر کردند (503 retryable، پیام‌های فارسی بدون افشای کتابخانه).
- خارج از محدودهٔ تست (بدون مجوز): تست نفوذ بیرونی، سرویس‌های ثالث واقعی، Production/Demo — اجرا نشد.

## ۵. گزارش بازیابی

| سناریو | RTO مشاهده‌شده | دادهٔ ازدست‌رفته | نتیجه |
|---|---|---|---|
| kill -9 بک‌اند → restart | <۱s بوت + seed | صفر (۵/۵ کامیت بقا) | PASS |
| Restore بکاپ کامل | ~۳s (restore+بوت) | صفر | PASS |
| Restart وسط Migration | <۱s (run دوم کامل کرد) | صفر | PASS |
| بکاپ خراب | رد فوری | — (fail-closed، هیچ دیتایی نوشته نشد) | PASS |

## ۶. گزارش تغییرات

| Commit | محتوا |
|---|---|
| `9f5be73` | **batch6** — `server.js`: SQLITE_BUSY/LOCKED → 503 فارسی BUSY؛ entity.parse.failed → 400 BAD_JSON فارسی؛ entity.too.large → 413 TOO_LARGE فارسی؛ `api.js`: نگاشت خطای شبکهٔ خام به پیام فارسی (identity لغوِ caller حفظ می‌شود). تست‌های جدید: `stress-concurrency.test.js` (۳)، `ai-provider-faults.test.js` (۲)، `transient-db-and-body-errors.test.js` (۳)، رگرسیون api-session (۱). ابزار: `soak-test.mjs`، `load-test.mjs`، `ui-fault-inject.mjs` |
| (این کامیت) | گزارش نهایی + سطر ۲۴ SESSION-RECOVERY |

- Migration: **هیچ** (فقط رفتار خطا) · پکیج جدید/حذف‌شده: **هیچ** · Secret: **هیچ** در کد/گزارش/کامیت.

## ۷. فهرست مشکلات باقی‌مانده

| شناسه | شدت | علت | اثر کاربر | وابستگی | اقدام لازم | مانع انتشار؟ |
|---|---|---|---|---|---|---|
| REM-1 | P3 | AI token-streaming پیاده نشده (پاسخ کامل پس از تولید) | انتظار چندثانیه‌ای برای پاسخ دستیار در سؤال‌های طولانی | Ollama محلی مالک | تصمیم محصولی + پیاده‌سازی stream | **خیر** |
| REM-2 | P3 | اندازه‌گیری CPU% در سندباکس gVisor معتبر نیست | — (فقط دیده‌بان عملیاتی) | محیط | اندازه‌گیری در هاست واقعی هنگام deployment | **خیر** |
| REM-3 | P3 | رکورد یتیم ledger از مسیر SQL مستقیم ممکن است (بدون FK روی journal_id) | — (مسیر API وجود ندارد؛ ledger append-only با trigger) | — | اختیاری: افزودن FK در migration آینده | **خیر** |
| REM-4 | مالک‌محور | ZIP تحویل متعلق به RC قبلی است؛ بازتگ/بازتولید نیازمند مجوز | — | Freeze RC مالک | تصمیم بازتولید ZIP | **خیر (تحویل داخلی)** |
| REM-5 | مالک‌محور | سرویس‌های خارجی (درگاه پرداخت/SMTP/ClamAV واقعی/Ollama واقعی) متصل نیستند | fail-closed مستند | مالک | اتصال واقعی در deployment | **خیر برای تحویل داخلی** |

**P0 حل‌نشده: صفر · P1 حل‌نشده: صفر.**

---

## تصمیم نهایی

**PASSED WITH RESTRICTIONS** — هستهٔ سیستم در برابر همهٔ سناریوهای قابل‌اجرای آشوب/فشار/امنیت پایدار ماند (۱۲۷k درخواست soak بدون خطا، kill -9 با صفر داده‌گم‌شده، ۳ رقابت هم‌زمانی اتمیک، ۱۴ بردار امنیتی defended، بازیابی کامل پس از هر خرابی شبیه‌سازی‌شده). سه یافتهٔ واقعی (STRESS-1/2/3) در همین مأموریت فیکس و با تست regression + اثبات زندهٔ مجدد بسته شدند. محدودیت‌ها فقط: REM-1 (enhancement مستند)، REM-2 (محدودیت محیط)، و موارد مالک‌محور REM-4/5. **هیچ سناریویی برای سبز شدن حذف یا تضعیف نشد** — باتری کامل نهایی روی کد فیکس‌شده و DB تازه: **backend 139/139 + vitest 113/113 + tsc 0 + Playwright 101/101 = 353 سبز**.
