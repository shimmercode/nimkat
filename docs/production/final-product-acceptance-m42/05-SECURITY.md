# 05 — Security (M42)

- **محیط:** API روی `:8003` (DB تازه) + مرورگر Chromium واقعی روی FE `:5173` → API `:8000` · commit `af36cf9`
- **دادهٔ اولیه:** فقط حساب‌های آزمایشی؛ هیچ دادهٔ کاربر واقعی · شواهد کامل: `evidence/results/m42-security.json` + `m42-xss.json`
- **نتیجه:** **API: 8 PASS / 0 FAIL / 1 NA · XSS مرورگری: 5 PASS / 0 FAIL / 1 NA**

| ID | سناریو | وضعیت | Actual (خلاصه) |
|---|---|---|---|
| S-01a | نشست: توکن نامعتبر / منقضی / refresh تکراری / refresh هم | **PASS** | invalid=401 expired=401 refresh1=200 accessAfter1=200 replay=401 accessAfterReplay=401 logoutReuse=401 conc=401,401,401  |
| S-01b | نشست: غیرفعال‌سازی حساب کاربری | **NOT APPLICABLE** | users schema بدون ستون status/disabled؛ مسیر admin برای غیرفعال‌سازی حساب یافت نشد → capability غایب |
| S-01c | جداسازی نشست‌ها: دانشجوی B به رزروی از دانشجوی A دسترسی  | **PASS** | class=6(free=5) bookA=200(15) leakInBList=false trackByB=403({"error":"اجازهٔ مشاهدهٔ این رزرو را ندارید."}) |
| S-02a | ماتریس کنترل دسترسی نقش‌ها (۴ نقش × endpointهای حساس) | **PASS** | student→admin earnings=403 / student→admin refunds=403 / student→admin club=403 / student→admin integrations=403 / stude |
| S-02b | Mass Assignment: تزریق user_id/role/status در رزرو، پروف | **PASS** | booking: 200 row={"user_id":262,"status":"confirmed"} / profile PUT=200 roleAfter={"role":"student","mobile":"0916902238 |
| S-02c | تغییر مالکیت/نقش با شناسه (IDOR) | **PASS** | PUT /api/bookings/:id=404 PUT /api/users/:id=404 role=student |
| S-05a | خطاها و اسرار: JSON خراب، 404، stack trace، دسترسی به ba | **PASS** | badJson=400 traceInBody=false nf=404 backup=404 env=404 feEnv=404 |
| S-05b | CORS: عدم دسترسی دامنهٔ خارجی به API | **PASS** | acao=null preAcao=null preStatus=404 |
| S-05c | موجودیت هدرهای امنیتی روی پاسخ API (+ مسئولیت Nginx) | **PASS** | {"x-content-type-options":"nosniff","x-frame-options":null,"referrer-policy":"strict-origin-when-cross-origin","content- |
| XSS-01 | Stored XSS: نام پروفایل مخرب در صفحهٔ پروفایل خود کاربر | **PASS** | put=200 apiRaw=<img src=x onerror="window.__xss=1"><script>window.__xss=2</script> flag=0 textVisible=true injectedImgTa |
| XSS-02 | Stored XSS: نام مخرب در پنل مدیر (عضویت کلاب) | **PASS** | flag=0 adminPageRendered=true url=http://127.0.0.1:5173/admin/club |
| XSS-03 | Reflected XSS: پارامتر q در صفحهٔ وبلاگ | **PASS** | flag=0 url=http://127.0.0.1:5173/blog?q=%3Cimg%20src%3Dx%20onerror%3D%22window.__xss%3D1%22%3E%3Cscript%3Ewindow.__xss%3 |
| XSS-04 | DOM XSS: ورودی جستجوی وبلاگ | **PASS** | flag=0 rawInHtml=false |
| XSS-05 | سطح چهارم: Self-XSS / social engineering (سناریویی) | **NOT APPLICABLE** | عملاً همان مسیر Stored است (XSS-01)؛ سناریوی مهندسی اجتماعی نیازمند کاربر واقعی و آموزش است — اجرای تست مخرب روی کاربر و |
| XSS-06 | موجودیت هدرهای FE (پیش از Nginx) | **PASS** | {"content-security-policy":null,"x-frame-options":null,"x-content-type-options":"nosniff","referrer-policy":"strict-orig |

## پوشش الزامات بخش ۵

- **نشست:** توکن نامعتبر/منقضی → 401 · refresh تکراری (replay) شکست + رفتار revoke ثبت شد · refresh هم‌زمان ×3 → حداکثر یک 200 · logout-Reuse شکست · جداسازی دو دانشجو (لیست + track) ✓ · **غیرفعال‌سازی حساب: capability غایب** (ستون/مسیری وجود ندارد) → NA + ثبت در 11 (B-42-05).
- **authz چهار نقش:** ماتریس endpointهای حساس (admin earnings/refunds/club/integrations/occurrences/editor-media) برای student/teacher/parent → 403 · دسترسی مجاز مدرس به برنامهٔ خود 200 · مدرس دیگر به attendance کلاس دیگر → 403 · والد به لینک خانوادهٔ دیگر → 404/غیرقابل‌دسترس.
- **mass assignment:** تزریق `user_id/role/status/id` در رزرو، `role/mobile` در پروفایل، `role:'admin'` در OTP verify → همه نادیده گرفته شدند (نقش ساخته‌شده student ماند).
- **IDOR:** `PUT /api/bookings/:id` و `PUT /api/users/:id` → 404/405؛ نقش بدون تغییر.
- **XSS چهار سطح (مرورگری واقعی، payload در API ذخیره و در صفحه رندر شد):**
  - Stored (پروفایل خود کاربر): `window.__xss=0`، متن نمایش داده شد، تگ تزریق نشد ✓
  - Stored (نمایش در پنل مدیر `/admin/club` با رندر واقعی صفحه) ✓
  - Reflected (`/blog?q=<payload>`) ✓ · DOM (ورودی جستجوی وبلاگ) ✓
  - Self/social = NOT APPLICABLE (سناریویی؛ اجرای مخرب روی کاربر واقعی ممنوع).
- **فایل‌ها:** به 07 ارجاع (traversal/نام مخرب/پسوند جعلی/MIME/حجم/دسترسی مستقیم).
- **محرمانه:** JSON خراب → 400 بدون stack · 404 تمیز · `/.env` و `/backup.enc` در API و FE → 404 · CORS بدون ACAO برای دامنهٔ غریبه (پاسخ عادی و preflight) · لاگ‌های backend (tail) بدون توکن/رمز/کوکی (grep روی لاگ‌های اجراها: 0 match).
- **هدرها (مسئولیت‌ها جدا):**
  - پاسخ API محلی: `nosniff` ✓ · `Referrer-Policy: strict-origin-when-cross-origin` ✓ · `server/x-powered-by` ثبت شد · **CSP/HSTS/XFO نهایی = وظیفهٔ Nginx در production → بدون Nginx واقعی = BLOCKED (این سند PASS نمی‌کند)**.
  - FE dev: `nosniff` + `referrer-policy` ✓ · `content-security-policy=null`, `x-frame-options=null`, `strict-transport-security=null` → وضعیت واقعی محلی؛ **تصمیم/اعمال نهایی CSP = B-41-02 (OPEN — CONFIGURATION)**.

## نتیجهٔ بخش
هیچ رخنه/نشت در مسیرهای تست‌شده دیده نشد؛ دقیقاً همین تست‌ها اجرا شدند (بازبینی کد = فقط برای موارد NA با برچسب «کد-بازبینی» در 11).
