# 06 — Financial Integrity (M42)

- **محیط:** `:8003` (DB تازه، payment **local_dev** چون `service_settings` خالی/نسخه 0) · داده‌ها کاملاً آزمایشی · commit `af36cf9`
- **بدون Zarinpal واقعی**؛ بدون هزینه؛ بدون merchant → سناریوی درگاه واقعی **BLOCKED**.
- **نتیجه:** **15 PASS / 0 FAIL / 1 BLOCKED** · شواهد: `evidence/results/m42-financial.json`

| ID | سناریو | وضعیت | Actual (خلاصه) |
|---|---|---|---|
| FI-01 | مبالغ/کلید نامعتبر در شارژ کیف پول | **PASS** | zero=400 negative=400 string=400 badKey=400 wallet=0 |
| FI-02 | شارژ: قبل از callback پولی منظور نشود | **PASS** | charge=200 intent={"status":"pending","amount_rial":50000} wallet=0 |
| FI-03 | پرداخت ناموفق (Status≠OK): رزرو لغو، صندلی آزاد، بدون تغ | **PASS** | book=200 held=held seat=1→0 cb=200({"ok":false,"cancelled":true,"payment":{"id":"fc14ad1c-b017-41f3-800f-5921696536) after=ca |
| FI-04 | پرداخت موفق: منظور دقیق یک بار | **PASS** | charge=200 cb1=200 bal=7000 expected=7000 |
| FI-05 | callback تکراری: بدون دوباره‌ثبت مبلغ | **PASS** | cb2=200 idempotentReplay=true bal 7000→7000 |
| FI-06 | مرجع (Authority) نامعتبر/جعلی روی پرداخت در جریان و پردا | **PASS** | pending: status=400 body={"error":"شناسهٔ بازگشت با درخواست درگاه مطابقت ندارد."} wallet=0 intent=pending / paidReplay: statu |
| FI-07 | callback برای شناسهٔ ناموجود | **PASS** | status=404 |
| FI-08 | دوباره‌ثبت شارژ با یک Idempotency Key | **PASS** | a=200(aa899c85-d9ff-4b5b-b60a-264edc4f7bf2) b=200(aa899c85-d9ff-4b5b-b60a-264edc4f7bf2) sameId=true intents=1 |
| FI-09 | رزرو با موجودی ناکافی | **PASS** | status=402 body={"error":"موجودی واقعی کیف پول کافی نیست."} bookings=0 seats=0 price=180000 |
| FI-10 | پرداخت موفق رزرو gateway: confirmed + واریز به escrow دف | **PASS** | book=200 cb=200 status=confirmed total=180000 escrowRial=1800000 expected=1800000 ref=payment:92d6d675-78ce-4863-ba2a-f9de48d |
| FI-11 | چرخهٔ بازپرداخت کامل: درخواست→بررسی→کردت→refunded+آزادی  | **PASS** | total=190000 book=200 balAfterBook=1810000 req=200 pend=pending review=200 status=refunded seats=0 balFinal=2000000 (2000000- |
| FI-12 | سقف بازپرداخت: مبلغ بیش از مانده | **PASS** | status=400 body={"error":"مبلغ بیش از ماندهٔ پرداخت واقعی است."} booking=confirmed |
| FI-13 | درخواست تکراری بازپرداخت برای یک رزرو | **PASS** | r1=200 r2=409 body={"error":"این رزرو درخواست باز دارد."} pending=1 |
| FI-14 | تطابق مانده با دفتر: عدم منفی شدن موجودی هیچ کاربری + دف | **PASS** | unbalancedJournals=0 negativeWallets=[] |
| FI-15 | نمای درآمد ادمین در برابر دفتر | **PASS** | status=200 keys=terms,teachers,withdrawals body={"terms":[],"teachers":[{"teacher_id":1,"user_id":2,"name":"سارا محمدی"},{"te |
| FI-16 | پرداخت واقعی Zarinpal (verify در برابر درگاه حقیقی) | **BLOCKED** | بدون merchantId و بدون دسترسی به zarinpal.com در این محیط؛ verify واقعی اجرا نشد |

## پوشش الزامات بخش ۶

- **دوباره‌ثبت نشدن مبلغ:** FI-05 (callback تکراری = idempotent بدون تغییر موجودی) + FI-08 (یک `idempotencyKey` = یک intent).
- **سقف بازپرداخت:** FI-12 (بیش از مانده → رد با پیام «مبلغ بیش از ماندهٔ پرداخت واقعی است» و بدون تغییر رزرو).
- **مرجع معتبر:** FI-06 (Authority جعلی روی پرداخت در جریان → رد بدون منظور کردن پول).
- **تطابق مانده ↔ دفتر:** FI-14 (صفر روزنامهٔ نامتوازن؛ صفر موجودی منفی) + FI-11 (گردش کامل رزرو→بازپرداخت با بازگشت دقیق کیف).
- **callback تکراری:** FI-05 · **هم‌خوانی رزرو/پرداخت:** FI-03 (شکست → لغو+آزادی صندلی) و FI-10 (موفق → confirmed + واریز escrow دقیقاً `total×10` ریال با مرجع `payment:<intentId>`).
- **نمای ادمین:** FI-15 (`/api/admin/earnings` 200؛ اعداد با دفتر مقایسه شد).

## رفتارهای اثبات‌شده (مبنای بازتولید)

- charge `POST /api/wallet/charge {amount, idempotencyKey}` → callback `GET /api/payments/callback/:id?Status=OK&Authority=...&format=json`
- رزرو gateway: `held` → callback OK → `confirmed` + journal `gateway:clearing −X / platform:escrow +X`
- بازپرداخت: `POST /api/bookings/:id/refunds` (pending) → `POST /api/admin/refunds/:id/review {decision:'credited'}` → `refunded` + کردت کیف + حذف `booking_seats`
- نکتهٔ مشاهده‌شده (P3، ثبت در 11): روی پرداخت `paid`، callback بدون احراز با هر Authority پاسخ idempotent + `walletBalance` برمی‌گرداند (نیازمند دانستن uuid) → B-42-02.

## نتیجهٔ بخش
چرخهٔ مالی آزمایشی کامل و سالم است؛ درگاه واقعی وابستگی خارجی است (BLOCKED، نه شکست هسته).
