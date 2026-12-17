# 02 — Real User Journeys (M42)

- **محیط:** instance اختصاصی journeys روی `:8001` با DB تازهٔ `/tmp/m42-jr-data` · FE `:5173` · commit `af36cf9`
- **دادهٔ اولیه:** seed تازه + هویت‌های چرخشی هر اجرا (mobile تصادفی ۱۱ رقمی؛ OTP dev) · پرداخت local_dev (payment version=0)
- **قالب:** هر ردیف = یک Test ID با Expected/Actual/مدرک/شدت (جزئیات کامل در `evidence/results/m42-journeys.json`)
- **نتیجهٔ canonical (run5):** **38 PASS / 0 FAIL / 1 NOT APPLICABLE**

## جدول سناریوها (canonical)

| ID | سناریو | وضعیت | Actual (خلاصه) |
|---|---|---|---|
| ST-01 | ایجاد حساب آزمایشی با OTP | **PASS** | user={"id":112,"mobile":"09129002414","name":"کاربر نیمکت","role":"student","subtitle":"پروفایل کامل نشده","le |
| ST-02 | خروج و ورود مجدد | **PASS** | logout=200 afterLogout(panel)=401 relogin=true |
| ST-03 | مشاهده و جست‌وجوی کلاس‌ها | **PASS** | list=200(n=9) search=200(n=8) |
| ST-04 | جزئیات کلاس و مدرس | **PASS** | class=200 teacher=200 title=شیمی کنکور؛ مفاهیم، استوکیومتری و حل تست |
| ST-05 | رزرو کلاس با کیف پول | **PASS** | fund=true(bal=2000000) gw=skipped-local_dev-version0 occ=97 book=200 bid=3 taken(col)=4→4 {"ok":true,"bookingI |
| ST-06 | مشاهده رزرو در برنامه شخصی | **PASS** | mine=200 found=true status=confirmed |
| ST-07 | بررسی ظرفیت کلاس | **PASS** | seats=[{"seat":5,"booking_id":1},{"seat":6,"booking_id":3}] capacity=10 taken(col)=4 (نمایش عمومی taken استاتی |
| ST-08 | لغو رزرو (مسیر بازپرداخت محصول) | **PASS** | refundReq=200 review=200; booking=refunded; mySeats=[] allActive=[{"seat":5,"booking_id":1}] taken(col)=4 |
| ST-09 | بررسی آزاد شدن ظرفیت | **PASS** | mySeats=0 remaining=[{"seat":5,"booking_id":1}] taken(col)=4 |
| ST-10 | وضعیت پرداخت و کیف پول | **PASS** | balance=2000000 (انتظار: 2000000 = مانده+۲م شارژ، پرداخت و بازپرداخت خنثی) finance=200 txns=3 |
| ST-11 | مشاهده اعلان‌ها | **PASS** | status=200 items=0 |
| ST-12 | دسترسی به صفحات خصوصی | **PASS** | fe/panel=200 apiNoSession=401 |
| TE-01 | ورود با حساب مدرس | **PASS** | {"id":102,"mobile":"09120000102","name":"امیر رضایی","role":"teacher","subtitle":"دبیر فیزیک","letter":"ا","cr |
| TE-02 | مشاهده کلاس‌های اختصاص‌یافته | **PASS** | status=200 n=1 ids=6 |
| TE-03 | مشاهده اطلاعات دانشجویان مجاز | **PASS** | cal=200 sample={"timezone":"Asia/Tehran","occurrences":[{"id":97,"class_id":6,"teacher_id":2,"starts_at":17977 |
| TE-04 | مشاهده برنامه زمانی | **PASS** | classes=200(1) cal=200 items=18 |
| TE-05 | بررسی رویدادهای attendance/events (سرویس خاموش) | **PASS** | status=503 body={"error":"سرویس کلاس هنوز توسط مدیر فعال نشده است."} |
| TE-06 | مشاهدهٔ وضعیت حضور (endpoint مشاهده) | **PASS** | view=403 body={"error":"رزرو قطعی یا عضویت مدرس لازم است."} |
| TE-07 | ترتیب گاردهای attendance/events (B-41-01) | **PASS** | withSession=503 noSession=503 msg={"error":"سرویس کلاس هنوز توسط مدیر فعال نشده است."} |
| TE-08 | محدودیت دسترسی به کلاس مدرس دیگر | **PASS** | status=404 msg={"error":"کلاس متعلق به پروفایل شما پیدا نشد."} |
| TE-09 | خروج و ورود مجدد | **PASS** | logout=200 relogin=true |
| PA-01 | ورود با حساب والد | **PASS** | {"id":113,"mobile":"09139007915","name":"کاربر نیمکت","role":"parent","subtitle":"پروفایل کامل نشده","letter": |
| PA-06 | وضعیت بدون فرزند مرتبط | **PASS** | status=200 activeLinks=0 |
| PA-02 | مشاهده فرزند مرتبط (با دعوت واقعی) | **PASS** | invite=201 accept=true |
| PA-03 | اطلاعات و وضعیت آموزشی فرزند | **PASS** | fam=200 student=200 sample={"student":{"id":114,"name":"کاربر نیمکت"},"scopes":["reports"],"occurrences":[],"r |
| PA-04 | بررسی رزروها و برنامه | **PASS** | payload={"student":{"id":114,"name":"کاربر نیمکت"},"scopes":["reports"],"occurrences":[],"reports":[]} |
| PA-05 | محدودیت دسترسی به سایر خانواده‌ها | **PASS** | otherStudent=404 bogus=404 |
| PA-07 | خروج و ورود مجدد | **PASS** | logout=200 relogin=true |
| AD-01 | ورود با حساب مدیر | **PASS** | {"id":10,"mobile":"09120000000","name":"مدیر نیمکت","role":"admin","subtitle":"مدیر محتوای سایت","letter":"م", |
| AD-02 | مشاهده داشبورد | **PASS** | analytics=200 readiness=200 |
| AD-03 | ایجاد کلاس/جلسه آزمایشی (ایجاد کلاس جدید در محصول API ندارد  | **PASS** | createOcc=200 id=147 (کلاس‌سازی: NOT APPLICABLE — API ندارد) |
| AD-04 | تخصیص مدرس (اتصال مدرس به کلاس/تأیید حساب) | **PASS** | class6.teacher_id=2 applications=7 |
| AD-05 | بررسی دانشجویان و رزروها | **PASS** | payments=200 studentBookings=200 n=0 |
| AD-06 | تغییر ظرفیت کلاس | **NOT APPLICABLE** | API ویرایش کلاس/ظرفیت/وضعیت کلاس در محصول وجود ندارد (کاتالوگ seed-محور)؛ PUT → 404 |
| AD-07 | تغییر وضعیت (جلسهٔ ایجادشده → لغو) | **PASS** | cancel=200 |
| AD-08 | مدیریت کاربران آزمایشی (مسیرهای موجود: درخواست‌ها/بن‌ها) | **PASS** | applications=7 bans=200 |
| AD-09 | بررسی گزارش‌ها | **PASS** | audit=200 analytics=200 |
| AD-10 | بررسی دسترسی‌های مدیریتی | **PASS** | analytics=403 createOcc=403 |
| AD-11 | خروج و ورود مجدد | **PASS** | logout=200 relogin=true |

## شواهد Test Infrastructure (بدون حذف/ضعیف‌سازی)

- run1..run4 در `evidence/results/m42-journeys-run1..4.json` آرشیو شدند. شکست‌های آن‌ها **Hazard-of-harness** بود نه محصول و ریشه‌یابی شد:
  1. bid غلط (`book.json.bookingId` درست، نه `booking.id`);
  2. مدرس کلاس ۶ = user102 با mobile `09120000102` (نه `09121111111` — آن شماره در seed نقش student دارد);
  3. مشاهدهٔ برنامه از `GET /api/calendar?from&to` + `GET /api/teacher/schedule/classes` (موجودیت‌های فقط-POST);
  4. OTP والد نیازمند `role:'parent'` در verify (وگرنه student ساخته می‌شود);
  5. تداخل رزرو تکراری روی یک occurrence (409 «زمان با رزرو تداخل دارد» = **رفتار درست محصول**) → رفع با هویت چرخشی;
  6. assert ظرفیت: `classes.taken` استاتیک است؛ مبنا `booking_seats` per-booking (یافتهٔ B-42-01).
- **AD-06 (تغییر ظفیت کلاس از پنل ادمین):** capability در API وجود ندارد (هیچ مسیر POST/PUT/UPDATE classes) → **NOT APPLICABLE** (تعلیق در 11).

## نتیجهٔ بخش
هر چهار نقش (دانشجو ۱۲ · مدرس ۹ · والد ۷ · مدیر ۱۱ سناریو) بدون شکست واقعی سبز شدند؛ تنها NA = غایب‌بودن capability تغییر ظرفیت.
