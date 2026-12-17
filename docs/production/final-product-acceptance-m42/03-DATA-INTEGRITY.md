# 03 — Data Integrity (M42)

- **محیط:** instance اختصاصی `:8002` با DB تازهٔ `/tmp/m42-di-data` (و در طول ریشه‌یابی، اجرای مجدد روی همان DB) · commit `af36cf9`
- **قالب کامل هر تست** (مراحل/Expected/Actual/شدت/بازتولید/پیامد/پیشنهاد) در `evidence/results/m42-integrity.json`
- **نتیجه:** **9 PASS / 0 FAIL / 4 NOT APPLICABLE**

## جدول سناریوها

| ID | سناریو | وضعیت | Actual (خلاصه) |
|---|---|---|---|
| DI-01 | لغو رزرو و آزاد شدن ظرفیت | **PASS** | class=8(free=4) book=200 bid=20 bRow={"id":20,"user_id":131,"status":"confirmed","schema_version":2} stuId=131 refundReq |
| DI-02 | رزرو هم‌زمان چند دانشجو برای ظرفیت محدود (۸ نفر) | **PASS** | statuses=200,200,200,200,409,409 succ=4 gained=4 maxAllowed=7 illegalSeats=0 class8(cap=12,taken=5,free=4) |
| DI-03 | تغییر ظرفیت پس از رزرو | **NOT APPLICABLE** | PUT /api/classes/5 → 404 (capability غایب — کاتالوگ seed-محور) |
| DI-04 | غیرفعال‌کردن کلاس رزروشده | **NOT APPLICABLE** | DELETE → 404 (capability غایب؛ تنها لغو جلسه وجود دارد) |
| DI-05 | تغییر مدرس کلاس | **NOT APPLICABLE** | PUT → 404 (capability غایب؛ تغییر مدرس فقط در seed/اتصال حساب مدرس) |
| DI-06 | حذف/غیرفعال‌سازی حساب مرتبط با رزرو | **NOT APPLICABLE** | DELETE /api/admin/users/:id → 404 (capability غایب — endpoint وجود ندارد)؛ رزروهای کاربر 1 دست‌نخورده باقی ماندند |
| DI-07 | عملیات نیمه‌کاره و Rollback | **PASS** | occ999=409 sessions99=400 noKey=400 bookings 24→24 seats 22→22 |
| DI-08 | درخواست تکراری با Idempotency Key | **PASS** | first=200(25) second=200(25) sameId=true rows=1 |
| DI-09 | اجرای هم‌زمان عملیات متناقض (لغو + رزرو جدید هم‌زمان) | **PASS** | refundReq=200 review=200 newBook=200(27) oldStatus=refunded seat10 rows=0 |
| DI-10 | رکوردهای یتیم و ارتباطات نامعتبر (B-40-02) | **PASS** | FK tables=0/103 without=103 / orphans={"bookings_bad_class":0,"bookings_bad_user":0,"occ_bad_class":0,"bo_bad_booking":0 |
| DI-11 | صحت تاریخ و زمان occurrenceها | **PASS** | badRange=0 tooLong=0 future1y=0 pastActive=0 sample=[{"id":1,"class_id":1,"starts_at":1797703200000,"ends_at":1797708600 |
| DI-12 | بررسی ثبات وضعیت رزرو پس از restart | **PASS** | snapshot saved (27 bookings) |
| DI-13 | سازگاری اطلاعات بین پنل دانشجو/مدرس/مدیر | **PASS** | latest={"id":27,"code":"NK-45FHX439","user_id":141,"status":"confirmed"} inOwnerList=true ownerView=200 trackReal=200({" |

## بازبینی مستقل B-40-02 (محدودیت DB در برابر کنترل Application — بدون FK/Migration جدید)

- `PRAGMA foreign_key_list` روی جدول‌های کلیدی: **هیچ FK دکلراتیو ثبت نشد** (محدودیت DB — همان تشخیص M41).
- پروب زندهٔ application (DI-10):
  - کاوش یتیم: **0 رکورد یتیم منطقی** (bookings↔classes/users، occurrences، booking_occurrences، booking_seats، payment_intents، ledger نامتعادل=0);
  - `occurrenceId/classId` ناموجود در POST رزرو → **4xx** (کنترل application سالم);
  - «بسته‌شدن» دو طرفه: حذف/تغییر کلاس از مسیر admin در API **وجود ندارد** (capability غایب → NA در DI-03..06) → ریسک یتیم‌شدن عملاً کنترل‌شده است.
- **جمع‌بندی:** محدودیت DB پابرجا اما کنترل application برای مسیرهای موجود کافی است؛ **پیشنهاد بدون اجرا:** FK در migration آینده (خارج از M42).

## یافته‌های رفتاری ثبت‌شده (بدون تغییر کد)

1. **بازپرداخت جزئی = رزرو confirmed می‌ماند** (کد: فقط `previous+amount===total` → refunded و آزادسازی صندلی). طراحی درست است؛ تست اول با مبلغ ثابت ۱۹۰هزار روی کلاس ۳۸۰هزاری FAIL داد → اصلاح مقدار به `total` واقعی (شواهد در JSON).
2. **`classes.taken` استاتیک** و در API هرگز UPDATE نمی‌شود؛ مبنای صندلی `booking_seats` است → نمایش عمومی ظرفیت بعد از رزرو عقب‌مانده = **B-42-01 (P3)**؛ oversell نمی‌شود چون سقف با صندلی گرفته‌شده اعمال می‌شود (ایمنی در DI-02 اثبات شد).
3. DI-12 (اسنپ‌شات رزروها) در 08 مقایسه شد: `evidence/results/m42-bookings-before-kill.txt` = بعد از `kill -9` برابر ✓.

## نتیجهٔ بخش
صحت داده در مسیرهای موجود تأیید شد؛ ۴ NA همه غایب‌بودن capability تغییر/حذف از پنل ادمین است (نه شکست).
