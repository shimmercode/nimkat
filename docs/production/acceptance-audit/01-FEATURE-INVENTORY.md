# ۰۱ — موجودی قابلیت‌ها (Inventory) — ممیزی M40

**مبنای استخراج:** کد واقعی (`frontend/src/app`، `frontend/src/views`، `backend/src/modules/*`) + اجرای باطری‌های تست + probeهای دستی. **نه README.**
**کامیت:** `5a56204` · **تاریخ:** ۲۰۲۶-۱۲-۱۷

## راهنمای وضعیت (۷گانه)
`کامل` = پیاده‌سازی + پوشش تست معنادار پاس · `ناقص` = هست ولی پوشش/جزئیات کم · `صرفاًUI` = ظاهر هست/داده یا زنجیره ناقص · `وابستهٔ خارجی` = کد هست اما بدون سرویس/کلید خارجی قابل استفاده نیست · `غیرفعال` = به‌صورت پیش‌فرض خاموش و بدون پیکربندی · `دارای باگ` = باگ ثبت‌شده · `نامشخص` = نتوانستیم در این مأموریت بسنجیم.

**کلید شواهد:** `[E2E]` = تست مرورگر واقعی پاس/شکست · `[UT]` = unit/backend/vitest پاس · `[API]` = probe دستی این ممیزی · `[DB]` = بررسی دیتابیس آزمایشی · `[CODE]` = فقط بازبینی کد (تست واقعی نشد).

---

## ۱. احراز هویت، نشست، OTP، نقش‌ها — **کامل** `[E2E][UT][API][CODE]`
- OTP با `devCode` فقط غیرتولید؛ در production نیازمند سرویس SMS (زیربنا: `auth/security.js` — `NIMKAT_SECRET≥32`، اعتبارسنجی Cookie Secure/SameSite، cooldown 60s، OTP 120s).
- محدودیت نرخ پیش‌فرض از کد: IP=30 / موبایل=5 / verify تولید=60 (`auth/index.js:56-79`).
- نشست‌ها: access 15min + refresh 7d، revoke با logout؛ `auth_sessions` صفر منقضی‌باز `[DB]`.
- تست‌های E2E: `login-search-regression` (۱۰ سناریو)، `page-editor` OTP/logout، iframe cross-site، SMS autofill — پاس `[E2E]`.
- probe دستی: ورود student+admin، `GET /auth/me` `[API]`.
- نقش‌های کد: `admin`،`moderator`،`teacher`،`student`،`parent` (+guest/unauth).

## ۲. سایت عمومی، CMS صفحات، ویرایشگر — **کامل** `[E2E][UT]`
- ۱۶ صفحهٔ عمومی + `p/[slug]` SSR؛ ویرایشگر `editor` (۲ صفحه) با grid زنده، draft/publish، بازیابی localStorage، آپلود رسانه با تبدیل webp.
- E2E: `page-editor` (۹ سناریو)، `zz-editor-advanced` (۲)، `zz-sixpack-cycles` (۱)، `zz-final-mission F/5`، sitemap/rss — پاس `[E2E]`.
- هدرهای امنیتی پایهٔ Next (`nosniff`,`Referrer-Policy`) مشاهده شد `[API]`.

## ۳. استاد، کلاس، جستجو، نقشه و منطقه — **دارای باگ (جزئی)** `[E2E]` + B-40-01
- ۷ endpoint استاد + جستجوی زنده، پیشنهادها، توزیع، by-area؛ نقشهٔ ۳۱ استان (Natural Earth) با tooltip/کیبورد/ SR-name.
- E2E: `zz-map-geo GEO1-10`، `zz-m27-experience`، `zz-final-mission F/1,F/6`، `zz-teacher-details` — پاس `[E2E]`.
- **باگ:** تقویم رزرو `/classes/6` روز قابل‌رزرو=۳ (<۵) و صفر `class_occurrences` آینده برای کلاس‌های ۱/۶ → **B-40-01** `[E2E][DB]`.
- `GET /teachers` (لیست) وجود ندارد (فقط `/teachers/[id]`)؛ از صفحات عمومی هم به آن لینکی نیست — لینک لیست، `/classes` است `[CODE]`.

## ۴. رزرو، برنامه، جابه‌جایی، حضور و غیاب — **کامل (با وابستگی تاریخ B-40-01)** `[E2E][UT]`
- رزرو تک‌/چندجلسه‌ای از تقویم شمسی، کد رهگیری، کنسل با قاعده، reschedule جمعی/جزئی + بازپرداخت.
- E2E: `zz-operations` (برنامهٔ هفتگی→reschedule→بازپرداخت→داشبورد)، `final-qa-gate B3&B4` (**شکست** — قسمت تقویم)، `F/2` پاس `[E2E]`.

## ۵. پرداخت، کیف پول، بازپرداخت، دفتر کل — **کامل در sandbox/غیرتولید؛ وابستهٔ خارجی برای live** `[E2E][UT][API][DB][CODE]`
- درگاه زرین‌پال (sandbox) + ارائه‌دهندهٔ `local_dev` فقط غیرتولید با `version===0` (`providers.js:66`)؛ fail-closed صریح503 هنگام غیرفعال/پیکربندی‌نشده `[E2E: zzz-bx-gateway-failclosed]`.
- کیف پول، شارژ، پرداخت سفارش، کوپن، earnings/withdrawals؛ `payment_intents` با `idempotency_key` و ایندکس یکتای `reference` `[DB]`.
- دفتر کل: `ledger_journals`+`ledger_entries`، **۱۴ ژورنال، ۰ نامتوازن** `[DB]`.
- probe دستی: callback جعلی→404؛ IDOR پرداخت→404؛ فعال‌سازی بدون کلید→422 (درست) `[API]`.
- **Go-Live واقعی: بدون MerchantId مسدود** → `07` و B-40-03.

## ۶. پنل ادمین (۱۱ صفحه) و مجوزها — **کامل** `[E2E][API]`
- مسیرها: `admin/{analytics,blog,chat,club,earnings,finance,integrations,reviews,shop,support,teaching}` + `editor[/{slug}]` (بدون index — `/admin` 404 است و هیچ لینکی هم به آن ندارد).
- authz: شاگرد→`admin/analytics|payments|support` = **403**؛ بدون ورود→401 `[API]`.
- E2E: تقریباً همهٔ گروه‌های `zz-*` (integrations، analytics، readiness، refunds، moderation، teaching review…) `[E2E]`.
- اسکرین‌شات واقعی `admin-analytics` و `admin-integrations` در `screenshots/`.

## ۷. پشتیبانی + دستیار دانش (AI) — **کامل در موتور داخلی؛ وابستهٔ خارجی در موتور Ollama** `[E2E][CODE]`
- پیش‌فرض: `engine=knowledge` (داخلی، **enabled:true**) با SLA60، سلام پیش‌فرض؛ موتور `ollama` با مدل `qwen2.5:7b` اختیاری `[CODE]`.
- E2E: `support-responsive` (۸ نما‌عرض + escalation/ادمین/دانش) — پاس `[E2E]`.
- موتور Ollama واقعی تست **نشد** (میزبان در دسترس نیست) `[CODE]`.

## ۸. چت (نیم‌چت) با فیلتر و محتاط — **کامل** `[E2E][UT]`
- ۱۵ endpoint شامل گزارش/بن/محتاط‌گری ادمین؛ E2E `remaining-flows` (دعوت خصوصی، چت زنده، فیلتر کلمات، تعدیل انسانی، صفحه‌بندی) + `admin/chat` `[E2E]`.

## ۹. نیمکت کلاب (گیمیفیکیشن) — **کامل** `[E2E]`
- سطوح، مأموریت، مدال، چرخ، رنکینگ، نشست‌ها؛ E2E: `zz-club-audit` (۳)، `zz-m27-experience M27/3`، `remaining-flows` تخفیف کلاب `[E2E]`.

## ۱۰. فروشگاه/سفارش/وابستگی (affiliate) — **کامل** `[E2E][UT]`
- E2E: `zz-commerce` (۲ — پرداخت کیف پول بدون موجودی بدون سفارش بی‌اعتماد، رد دعوت نامعتبر، affiliate) + پروفایل/درخواست موبایل `[E2E]`.

## ۱۱. فایل‌های آموزشی + اسکن ClamAV — **وابستهٔ خارجی / غیرفعال** `[CODE][E2E:بدون clamd]`
- آپلود/دانلود/سهمیه کد دارد؛ اسکنگر پیش‌فرض غیرفعال و بدون daemon → 503 صریح (`education/materials.js:7-8`) `[CODE]`.
- **تست واقعی با clamd نشد** (سرویس در دسترس نیست). دسترسی دانش‌آموز به فایل‌ها در E2E بخش‌های مختلف پاس `[E2E]`.

## ۱۲. کلاس آنلاین (Skyroom) — **وابستهٔ خارجی / غیرفعال** `[CODE]`
- تنظیمات `classroom`: پیش‌فرض غیرفعال، provider=skyroom، domain خالی، secrets: apiKey+webhookSecret `[CODE]`.
- **هیچ تست واقعی اتصالSkyroom نشد** (کلید/دامنه نداریم) `[CODE]`.

## ۱۳. خانواده/ولیّ امر — **کامل** `[E2E]`
- ۲ صفحهٔ `parent` + ۵ endpoint خانواده؛ E2E `zz-next-modules`: OTP جداگانهٔ ولی، اعطای scope فرزند، ابطال دسترسی از UI واقعی `[E2E]`.

## ۱۴. درخواست میز مدرس + داشبورد معلم — **کامل** `[E2E]`
- ۱۲ مرحله‌ای با draft، ۷ رضایت، پاداش پس از تعدیل ادمین (`remaining-flows`) + `zz-teacher-details` (ذخیره/بارگذاری، RTL، نقش‌بندی دانش‌آموز) `[E2E]`.
- ۹ صفحهٔ teacher + `teacher/onboarding|application|teaching-details|schedule` API.

## ۱۵. اعلان‌ها، PWA، RSS/sitemap — **کامل** `[E2E]`
- PWA offline هرگز دادهٔ شخصی/پرداخت موفق جایگزین نمی‌کند (`login-search-regression`)؛ اعلان‌های نظرسنجی/حضور در `zz-bx-group/zz-operations` `[E2E]`؛ `rss.xml` + `sitemap` پاس `[E2E][API]`.

## ۱۶. بلادرنگ (SSE) و مدیا — **کامل (heartbeats از کد؛ رسانه از E2E)** `[E2E][CODE]`
- SSE با heartbeat و بررسی revoke/access در هر ضربان (`realtime/index.js:16-19`) `[CODE]`.
- آپلود رسانهٔ ویرایشگر با تبدیل webp و انتخاب در اینسپکتور: E2E پاس `[E2E]`.

---

## خلاصهٔ شمارش (از همین inventory — نه تخمین)
| وضعیت | تعداد بخش |
|---|---|
| کامل | **۱۲** (شامل ۲ با قید جزئی: بخش۴ با B-40-01، بخش۷ با موتور ollama تأییدنشده) |
| دارای باگ | **۱** (بخش۳ — B-40-01) |
| وابستهٔ خارجی/غیرفعال | **۲** (بخش۱۱ ClamAV، بخش۱۲ Skyroom) |
| صرفاًUI / نامشخص | **۰** |
| نکته: پرداخت (بخش۵) برای **live** وابستهٔ خارجی است ولی زنجیرهٔ داخلی‌اش کامل و تست‌شده است. |
