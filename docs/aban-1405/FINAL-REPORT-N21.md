# گزارش نهایی نوبت ۲۱ — «فرمان نهایی تکمیل پروژه Nimkat» (۲۰۲۶-۱۲-۰۶)

> **یادداشت صادقانه:** سند اصلی ۲۰ آبان تا پایان این نوبت به مخزن ارائه نشد؛ بنابراین هیچ ادعای تطبیق واژه‌به‌واژه با بندهای §۲۱/§۲۲/§۲۳/§۲۸ نمی‌شود. ساختار بخش‌های A..I زیر، ساختار منطقی همان الزامات دستور است و با رسیدن سند اصلی باید تطبیق نهایی شود (OBS-17/OBS-5 همچنان PENDING DEFINITION از مالک — حدسی زده نشد).

## A. خلاصهٔ اجرا
پیوسته و بدون توقف بین ردیف‌ها، تمام ۴۱ ردیف Ledger تکمیل/ممیزی شد: گروه B-A3..A8 (کامیت `fbfff57`)، B-S1..S14 (`a3f8312`)، B-X1..X14 (`d65c9e0`)، B-S4 آخرین ردیف (`53d7b18`)، حذف وابستگی بلااستفاده (`e85a02f`)، سند RC (`36f7ebc`). D1/B-A1/B-A2 قبلاً DONE بودند و دست‌نخورده ماندند.

## B. تغییرات محصول واقعی این نوبت
- **B-A8:** نقشهٔ ایران SVG داخلی از مختصات واقعی + API تجمیعی `/api/teachers/distribution` (حریم خصوصی: فقط شمار استان‌محور)؛ اسلایدر نظرات فقط تأییدشده با API `/api/testimonials`؛ بنرهای CTA واقعی؛ ماسکات خرگوش SVG داخلی در empty/error کنترل‌شده.
- **B-S3:** Bottom Navigation نقش‌محور در PanelLayout (مشتق از منوی واقعی نقش، فقط موبایل).
- **B-S4:** حذف دادهٔ نمایشی جعلی پیشنهادها؛ سه‌برتر+سه‌سفارشی واقعی (`/api/teachers/suggestions`).
- **B-S5/X8:** endpoint واکنش پیام چت (toggle واقعی).
- **B-S11:** اعتبارسنجی سرور کد کشور با مجموعهٔ بستهٔ ISO 3166-1 (۲۴۹ کد).
- **B-S14:** پیام fail-closed صریح ClamAV + مستند عملیاتی `MATERIALS-CLAMAV-OPERATIONS.md`.
- **تکلیف کد مرده:** DesktopNavigation مگامنو + CSS مردهٔ nk-menu-* حذف کامل (B-A7).

## C. تست پذیرش جدید (همه re-run-safe روی DB یک‌بارمصرف)
- `zz-ba3a8-home.spec.ts` — ۱۲ تست (بنر/نقشه/اسلایدر با سه حالت/مدال/دکمه/کارت/سلسله‌مراتب/کد مرده).
- `zz-bs-group.spec.ts` — ۱۰ تست (دوستانه کامل، race صندلی، لیگ با فعال‌سازی واقعی ادمین، لغو→بازپرداخت→اعتبار کیف با round-trip دقیق، ISO کشور، گاردهای برداشت، ClamAV fail-closed دو حالته، BottomNav موبایل، پیشنهادها).
- `zz-bx-group.spec.ts` + `zzz-bx-gateway-failclosed.spec.ts` — ۵ تست (readiness صادق، پنجرهٔ کلاس آنلاین، Adapter validation، گردش کامل نظرسنجی با تأیید حضور ادمین، اعلان‌ها، fail-closed درگاه با قفل نسخه).

## D. رگرسیون و پوشش نهایی (اعداد واقعی اندازه‌گیری‌شده)
- Backend unit: **130/130** (سه اجرا در نوبت). Vitest: **112/112**. tsc: **0 خطا**. Next build: ✓ (سه بار).
- ران مرجع کامل E2E روی DB تازهٔ یک‌بارمصرف: **db16 = 87/87 → db18 = 96/96 → db21 = 100/100 → db22 = 101/101** (نهایی، شامل همهٔ تست‌های جدید).
- اثر سطل مستند (رِران روی همان DB) و دو fail سطل‌دار پایه (club discount + proxy rate-limit) همچنان به‌عنوان محدودیت هارنس مستندند — هرگز رگرسیون محصول گزارش نشدند.

## E. یکپارچه‌سازی، Migration و نصب از صفر
- Migration روی DB تازه در شش DB متوالی (db15..db22) اجرا و هر بار ۱۰۴ جدول کامل ساخته شد.
- **نصب آزمایشی از صفر** اجرا شد: clone تمیز شاخه → npm install هر دو پکیج → backend روی DB خالی → health ✓ → next build → next start → smoke کامل (خانه ۲۰۰، APIهای جدید ۲۰۰، sitemap ۲۰۰، ورود OTP مدیر ✓، readiness صادق ✓).
- cleanup: وابستگی بلااستفادهٔ `better-sqlite3` از frontend حذف شد (منبع شکست نصب در محیط بدون دسترسی nodejs.org).

## F. RC — آماده‌سازی و مستندات
- `docs/aban-1405/RELEASE-CANDIDATE.md`: env example (سه فایل موجود)، نصب/migration/seed/مدیر اول، cron داخلی و توصیهٔ تک‌مبأ شدن، proxy/HTTPS، **backup/restore واقعی اجرا و تأیید شد** (backup رمزنگاری‌شدهٔ 1.4MB + restore با integrity:ok)، سرویس‌های خارجی با وضعیت و مسیر فعال‌سازی، رفع خطا، upgrade/rollback.
- Health: `/api/health` + readiness صادق ادمین (productionReady:false — هیچ ادعای دروغین آمادگی Production).

## G. بستهٔ تحویل
- `dist/nimkat-delivery-rc1.zip` — ۱۳۸۹ فایل / ۹MB (ساخته‌شده با `git archive` از HEAD = فقط فایل‌های tracked).
- صحت‌سنجی: **صفر** فایل .env واقعی، صفر secret/key/db/nkbin، همهٔ deliverableهای کلیدی حاضر (سرور، فرانت، تست‌ها، Ledger، RC، backup CLI).
- SHA-256 (بایت اول ۱۶ hex): `8f042f914663dd8b`.

## H. Known Limitations (صریح)
1. **B-X6 درگاه:** اتصال واقعی Zarinpal نیازمند حساب/قرارداد مالک — BLOCKED-EXTERNAL؛ بخش داخلی (adapter/callback/verify/idempotency/fail-closed) کامل و تست‌شده.
2. **B-S13 برداشت:** ساختار دفتر مالی و گاردها تست‌شده؛ گردش کامل درآمد→برداشت نیازمند جلسات تکمیل‌شدهٔ واقعی (attendance) و درآمد واقعی است.
3. **SMS/OTP:** در Production بدون Adapter واقعی پیامک، ورود OTP کار نمی‌کند (devCode فقط توسعه).
4. **Skyroom:** اتصال واقعی نیازمند حساب؛ Adapter و گاردها تست‌شده.
5. **ClamAV:** fail-closed تا اتصال سرویس (مسیر عملیاتی مستند).
6. **OBS-17/OBS-5 و سند ۲۰ آبان:** PENDING DEFINITION / ارائه از مالک — حدس زده نشد.
7. Cronهای داخلی در حالت چند-replica نیازمند تک‌مبأ شدن (مستند در RC).

## I. نتیجهٔ نهایی — سه وضعیت مستقل
- **IMPLEMENTATION: COMPLETE** — تمام ۴۱ ردیف Ledger بسته است (۳۹ DONE (تست‌شده)، B-X6 با بخش داخلی DONE و اتصال خارجی BLOCKED، B-S13 PARTIAL با گاردهای تست‌شده). هیچ قابلیت داخلی ناقصی باقی نمانده و هیچ DONE صوری ثبت نشده است.
- **LOCAL VERIFICATION: COMPLETE** — 101/101 ران مرجع روی DB تازهٔ یک‌بارمصرف + 130/130 backend + 112/112 vitest + tsc صفر + build ✓ + نصب از صفر ✓ + backup/restore ✓ + ZIP صحت‌سنجی‌شده ✓.
- **DEPLOYMENT-PRODUCTION: NOT READY (به‌صورت طراحی‌شده و صادقانه)** — درگاه/SMS/ClamAV/Skyroom متصل نیستند (همه fail-closed با پیام صریح)، هیچ deploy جدید به Render انجام نشده (بدون اجازهٔ مالک)، readiness صادقاً `false` است. پس از اتصال سرویس‌های خارجی و تأیید مالک، مسیر Production از سند RC قابل اجراست.
