# NGL-07 — گزارش اختلاف Commitها و وضعیت Git

تاریخ: ۲۰۲۶-۱۲-۱۸ · شاخه: `arena/a0252607-nimkat`

## ۱. وضعیت زنجیره

```
55234ec NGL-01  charter
0b1d151 NGL-02  backend
65035f7 NGL-03  lobby UI          (amend: 6545d5d → 65035f7)
e5c60c0 NGL-04  gameplay E2E      (amend: cf8d0ea → e5c60c0)
ae301a7 NGL-05  admin console
ce3a802 NGL-06  isolated build verification   ← HEAD = origin در ابتدای NGL-07
```

- `git log --grep=NGL-` شش کامیت NGL-01..06 را نشان می‌دهد؛ همه push شده‌اند.
- HEAD و origin روی `ce3a802` برابر بودند؛ `ls-remote` نیز همان را تأیید کرد.

## ۲. اختلاف `cf8d0ea` و `e5c60c0`

`cf8d0ea` = کامیت اولیهٔ NGL-04. بلافاصله پس از آن، اجرای smoke رگرسیون NGL-04 ۱۲ اسکرین‌شات `docs/game-league/screenshots/ngl03-*.png` را بازتولید کرد (محتوای باینری PNG عوض شد؛ کد دست‌نخورده بود). برای اینکه درخت تمیز بماند، همان کامیت با `git commit --amend --no-edit` جایگزین شد و `e5c60c0` پدید آمد.

اثبات با `git diff --stat cf8d0ea e5c60c0`:

| فایل | تغییر |
|---|---|
| `docs/game-league/screenshots/ngl03-detail-math-desktop.png` | فقط باینری |
| … (۱۲ فایل `ngl03-*.png`) | فقط باینری |
| مجموع | **۱۲ فایل PNG · ۰ insert · ۰ delete** |

یعنی **هیچ تفاوت متنی/کدی بین کامیت اولیه و نسخهٔ نهایی NGL-04 وجود ندارد**؛ فقط اسکرین‌شات‌های بازتولیدشده اضافه شده‌اند.

همین الگو یک بار دیگر هم در NGL-03 رخ داد: `6545d5d` ← `65035f7` (amend برای همان دلیل).

## ۳. تغییرات مرحلهٔ NGL-07 (پس از پذیرش، در کامیت docs)

اصلاحات «فقط همان مورد» که در گزارش اصلی بند۲ آمده:

| فایل | تغییر |
|---|---|
| `backend/src/modules/gameleague/engine.js` | ثبت `game_results` برای دوئل + اعمال سقف روزانه در پرداخت دوئل |
| `backend/tests/gameleague.test.js` | ادعاهای تاریخچهٔ دوئل برای هر دو طرف + تست سقف (cap=0 → بدون پرداخت، تاریخچه سالم) |
| `frontend/src/views/league/play/useSession.js` | toast خطای شبکه در `act`/`submit` به‌جای unhandled rejection |
| `frontend/src/views/league/play/games.jsx` | گارد `null` برای دو call-site نتیجهٔ `act` |
| `docs/game-league/NGL-07-*.md` + `screenshots/ngl07-*.png` (۱۹ فایل) + بازتولید `ngl04-*.png` | گزارش‌ها و تصاویر |

اسکریپت‌های E2E این مرحله مانند NGL-04..06 در `/tmp/ngl-iso/frontend` می‌مانند (ابزار تست، نه محصول).

## ۴. عدم دست‌زدن به M43

- `frontend/.next/BUILD_ID = blS7GMXJYX-Dh1FoN7coJ` با mtime `2026-۱۲-۱۷` — قدیمی‌تر از کل پروژهٔ NGL؛ در ۱۲ ساعت اخیر **۰ فایل artifact build** تغییر کرده است.
- تنها فایل‌های تازهٔ `.next` تعداد۱۸۶ مسیر `server/route-cache/**` است که کش رندر runtime است و با اجرای خودِ تست‌های E2E نیمکت روی `:5173` تولید می‌شود؛ `.next` در git نادیده گرفته می‌شود و build/chunkها دست‌نخورده‌اند.
- فرایند backend مادر (`:8000`, pid72930 از ساعت15:10) بدون restart باقی ماند؛ هیچ deploy/release انجام نشد.

## نتیجه

زنجیرهٔ NGL یکپارچه و push‌شده است؛ تنها «اختلاف commitها» مربوط به amend اسکرین‌شات‌هاست (۰ تغییر کد)؛ تغییرات NGL-07 محدود به سه اصلاح یافته + گزارش/تصاویر است و M43 دست‌نخورده مانده است.
