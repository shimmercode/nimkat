# ۰۳ — موجودی API — ممیزی M40

**کامیت:** `5a56204` · استخراج: `grep -rE "app\.(get|post|put|patch|delete)\("` روی `backend/src/**/*.js`
**شمارش:** **۲۱۹ ثبت‌نام مسیر** (`get94 · post110 · put12 · delete3`) → **۲۱۸ مسیر یکتا** پس از حذف تکرار.

> طبق مأموریت: این فهرست از **کد واقعی** است نه README. وضعیت‌های تست در `04` و `06`؛ شمارهٔ باگ‌ها در `05`.

## خلاصه به‌تفکیک پیشوند
| پیشوند | تعداد | پیشوند | تعداد |
|---|---|---|---|
| `/api/admin/*` | ۶۳ | `/api/panel/*` | ۳ |
| `/api/chats/*` | ۱۵ | `/api/editor/*` | ۳ |
| `/api/club/*` | ۱۴ | `/api/earnings/*` | ۳ |
| `/api/teacher/*` | ۱۲ | `/api/classroom/*` | ۳ |
| `/api/support/*` | ۱۱ | `/api/classes/*` | ۳ |
| `/api/pages/*` | ۱۱ | `/api/blog/*` | ۳ |
| `/api/teachers/*` | ۷ | `/api/affiliate/*` | ۳ |
| `/api/friendly/*` | ۷ | `/api/wallet` + charge | ۲ |
| `/api/materials/*` | ۶ | `/api/schedule/*` | ۲ |
| `/api/auth/*` | ۶ | `/api/profile` | ۲ |
| `/api/shop/*` | ۵ | `/api/payments/*` | ۲ |
| `/api/notifications/*` | ۵ | سایر تکی (health, contact, search, …) | ۱۴ |
| `/api/family/*` | ۵ | `/api/bookings/*` | ۵ |
| `/api/templates/*` | ۳ | | |

## گروه‌های کلیدی و نتایج probe این ممیزی

### احراز هویت (`/api/auth`) — ۶
`GET /auth/me` · `POST /auth/otp/request` · `POST /auth/otp/verify` · `POST /auth/refresh` · `POST /auth/logout` · `POST /auth/logout-all`
- probe: ورود OTP با `devCode` غیرتولید پاس؛ logout بدون توکن CSRF → 403 پاس.

### ادمین (`/api/admin`) — ۶۳ (بزرگ‌ترین گروه)
`GET` ۲۵ مورد شامل `analytics, audit, readiness, payments, refunds, earnings, integrations, blog, reviews, shop, support(+id/guests/workflow), teaching, club(+sessions), chat(bans|moderation|reports|rooms), affiliates`
`POST` ۳۰ مورد (بازبینی درخواست‌ها، اعلان settlement، پاسخ پشتیبانی، تأیید نشست کلاب، occurrences/لغو، withdrawals، schedule proposals، …)
`PUT` ۶ مورد: `blog/:id` · `chat/moderation` · `club/config` · **`integrations/:service`** · `support/articles/:id` · `teaching/agreement`
- probe: دسترسی شاگرد/بدون ورود → **403/401** پاس؛ `PUT /integrations/payment` بدون کلید → **422 «پیش از فعال‌سازی، کلیدهای لازم را ثبت کنید»** (fail-closed درست).

### عمومی/محتوا
- `pages`: ۱۱ (publish/unpublish/versions/restore/from-template/public-index)
- `blog`: ۳ · `teachers`: ۷ (لیست/جزئیات/availability/reviews/by-area/distribution/suggestions)
- `classes`: ۳ · `search/suggestions`: ۱ · `promotions/home`: ۱ · `testimonials`: ۱ · `events`: ۱ · `calendar`: ۱ · `templates`: ۳
- probe: `search/suggestions` با payload SQLi → پاسخ JSON بی‌ضرر و جدول `users` سالم.

### رزرو/مالی
- `bookings`: ۵ (`POST /bookings`, `quote`, `mine`, `track/:code`, `:id/refunds`)
- `payments`: ۲ (`GET /:id`, `POST /callback/:id`) + `POST /callback` (عمومی) + `wallet/charge` + `refunds/mine` + `withdrawals`
- probe: `POST /payments/callback/999999` با بار جعلی → **404** پاس؛ `GET /payments/1` کاربر دیگر → **404** بدون افشا (IDOR پاس).
- داده: `payment_intents(idempotency_key, request_hash, UNIQUE reference partial)` + `ledger_journals/ledger_entries` (۱۴ ژورنال، ۰ نامتوازن).

### چت/کلاب/خانواده/پشتیبانی
- chats ۱۵ (پیام/واکنش/گزارش/بن/دعوت/typing/read) · club ۱۴ (spin/surveys/rewards/referrals/publications)
- family ۵ (invitations/accept/revoke/links) · support ۱۱ (guest threads/escalate/articles/info) + `admin/support` جدا

### مدرس/کلاس
- `teacher/*` ۱۲ (application/onboarding/teaching-details/schedule occurrences+cancel/reviews reply/course-requests)
- `classroom` ۳ (`:id/join`, `attendance/events`, `:id/attendance`) — وابسته به Skyroom در production (فعال‌سازی خارجی).
- `materials` ۶ (upload occurrence, download, sessions, revoke) — اسکن ClamAV fail-closed بدون daemon.

## فهرست کامل ۲۱۸ مسیر یکتا

```text
GET (94):
/api/admin/affiliates · /api/admin/analytics · /api/admin/audit · /api/admin/blog · /api/admin/chat/bans · /api/admin/chat/moderation · /api/admin/chat/reports · /api/admin/chat/rooms · /api/admin/club · /api/admin/club/sessions · /api/admin/earnings · /api/admin/integrations · /api/admin/payments · /api/admin/readiness · /api/admin/refunds · /api/admin/reviews · /api/admin/shop · /api/admin/support · /api/admin/support/:id · /api/admin/support/guests · /api/admin/support/guests/:id · /api/admin/support/workflow/:kind/:id · /api/admin/teaching · /api/affiliate · /api/auth/me · /api/blog · /api/blog/:slug · /api/blog/feed · /api/bookings/mine · /api/bookings/track/:code · /api/calendar · /api/chats · /api/chats/:id · /api/classes · /api/classes/:id · /api/classes/:id/schedule · /api/classroom/:id/attendance · /api/club · /api/club/academic · /api/club/catalog · /api/club/league · /api/club/publications · /api/club/sessions · /api/contact-messages · /api/earnings · /api/editor/media · /api/editor/media/:id · /api/events · /api/family · /api/finance/mine · /api/friendly · /api/health · /api/materials · /api/materials/:id/download · /api/materials/mine · /api/materials/sessions · /api/notifications · /api/pages · /api/pages/:slug · /api/pages/:slug/versions · /api/pages/:slug/versions/:vid · /api/pages/public-index · /api/panel/overview · /api/panel/student · /api/panel/teacher · /api/parent/students/:id · /api/payments/:id · /api/payments/callback/:id · /api/profile · /api/promotions/home · /api/refunds/mine · /api/schedule/mine · /api/search/suggestions · /api/shop/orders · /api/shop/products · /api/support/articles · /api/support/guest/threads/:id · /api/support/info · /api/support/threads · /api/support/threads/:id · /api/teacher/application · /api/teacher/onboarding · /api/teacher/schedule/classes · /api/teacher/teaching-details · /api/teachers · /api/teachers/:id · /api/teachers/:id/availability · /api/teachers/:id/reviews · /api/teachers/by-area · /api/teachers/distribution · /api/teachers/suggestions · /api/templates · /api/testimonials · /api/wallet

POST (109):
/api/admin/affiliates/:id/review · /api/admin/blog · /api/admin/chat/bans · /api/admin/chat/bans/:uid/unban · /api/admin/chat/reports/:id/resolve · /api/admin/chat/rooms · /api/admin/chat/rooms/:id/invitations · /api/admin/chat/rooms/:id/invitations/:uid/revoke · /api/admin/chat/rooms/:id/members/:uid/remove · /api/admin/club/activities · /api/admin/club/chat/:id/approve · /api/admin/club/claims/:id/fulfill · /api/admin/club/sessions/:id/verify · /api/admin/earnings/settle · /api/admin/earnings/terms · /api/admin/refunds/:id/review · /api/admin/reviews/:id/review · /api/admin/schedule/:id/proposals · /api/admin/schedule/batches · /api/admin/shop/orders/:id/address · /api/admin/shop/orders/:id/review · /api/admin/shop/products · /api/admin/support/:id/reopen · /api/admin/support/:id/reply · /api/admin/support/articles · /api/admin/support/guests/:id/reply · /api/admin/support/heartbeat · /api/admin/support/workflow/:kind/:id/assign · /api/admin/teaching/applications/:id/review · /api/admin/teaching/occurrences · /api/admin/teaching/occurrences/:id/cancel · /api/admin/withdrawals/:id/bank-details · /api/admin/withdrawals/:id/review · /api/affiliate/apply · /api/affiliate/attribute · /api/auth/logout · /api/auth/logout-all · /api/auth/otp/request · /api/auth/otp/verify · /api/auth/refresh · /api/bookings · /api/bookings/:id/refunds · /api/bookings/quote · /api/callback · /api/chats/:id/ban · /api/chats/:id/invitation · /api/chats/:id/join · /api/chats/:id/leave · /api/chats/:id/messages · /api/chats/:id/messages/:messageid/react · /api/chats/:id/messages/:messageid/report · /api/chats/:id/read · /api/chats/:id/typing · /api/chats/:id/unban · /api/chats/:room/messages/:id/like · /api/classroom/:id/join · /api/classroom/attendance/events · /api/club/academic · /api/club/notifications/read · /api/club/publications/:id/consent · /api/club/referrals/accept · /api/club/rewards/:id/claim · /api/club/spin · /api/club/surveys · /api/contact · /api/earnings/bookings/:id/terms · /api/earnings/terms/accept · /api/editor/media · /api/family/accept · /api/family/invitations · /api/family/invitations/:id/revoke · /api/family/links/:id/revoke · /api/friendly · /api/friendly/:id/invitations · /api/friendly/:id/invitations/:invite/revoke · /api/friendly/:id/leave · /api/friendly/:id/pay · /api/friendly/invitations/accept · /api/materials/:id/revoke · /api/materials/:occurrenceid · /api/notifications/:id/cancel · /api/notifications/:id/dismiss · /api/notifications/:id/read · /api/notifications/read-all · /api/pages/:slug/publish · /api/pages/:slug/unpublish · /api/pages/:slug/versions · /api/pages/:slug/versions/:vid/restore · /api/pages/from-template · /api/questions · /api/schedule/proposals/:id/respond · /api/shop/orders · /api/shop/orders/:id/cancel · /api/shop/orders/:id/return · /api/support/guest/start · /api/support/guest/threads/:id/escalate · /api/support/guest/threads/:id/messages · /api/support/threads · /api/support/threads/:id/escalate · /api/support/threads/:id/messages · /api/teacher/application · /api/teacher/course-requests · /api/teacher/onboarding/submit · /api/teacher/reviews/:id/reply · /api/teacher/schedule/occurrences · /api/teacher/schedule/occurrences/:id/cancel · /api/templates · /api/wallet/charge · /api/withdrawals

PUT (12):
/api/admin/blog/:id · /api/admin/chat/moderation · /api/admin/club/config · /api/admin/integrations/:service · /api/admin/support/articles/:id · /api/admin/teaching/agreement · /api/chats/:id/settings · /api/club/profile · /api/pages/:slug · /api/profile · /api/teacher/onboarding · /api/teacher/teaching-details

DELETE (3):
/api/admin/chat/bans/:uid · /api/chats/:id/messages/:messageid · /api/templates/:id
```

## یادداشت‌های فنی
- پیشوندهای مسیر: `app.get('/api/...')` عیناً ثبت شده‌اند؛ پراکسی Next (`/api/[...path]`) همه را از `:5173` به `:8000` می‌رساند و allowlist هدر دارد.
- **تکرار:** ۲۱۹−۲۱۸ = ۱ ثبت تکراری بی‌اثر (تفاوت عدد با unique).
- `GET /teachers` (لیست بدون id) وجود ندارد — از طریق `/api/teachers` و صفحهٔ `/classes` پوشش داده شده است.
