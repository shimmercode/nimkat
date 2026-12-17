# 03 — پذیرش API (M41)

**تاریخ اجرا:** 2026-12-17 (UTC) · **مبنای:** `36b0f78` · **فهرست:** ۲۱۸ مسیر یکتا (۲۱۹ route از جمله `GET /api/classroom/attendance/events`)، `/tmp/m40-api-list.txt`.

**روش:** پاکسازی خودکار `m41-api-sweep.js` روی هر ۲۱۸ مسیر × ۳ persona (anonymous / student `09120000001` / admin `09120000000`) = **۶۴۸ probe**، با `AbortSignal.timeout(8000)`، لغو بدنهٔ SSE، بدون `logout` در وسط (کشندهٔ session) و با `store` بعد از هر fetch (چون refresh توکن‌ها را rotate می‌کند). نتایج: `/tmp/m41-api-sweep.json`.

**جمع‌کل status:**

| persona | 200 | 400 | 401 | 403 | 404 | 409 | 429 | 503 | net-error |
|---|---|---|---|---|---|---|---|---|---|
| anon | 18 | 6 | 183 | 0 | 7 | 0 | 1 | 1 | 0 |
| student | 50 | 28 | 3 | 98 | 34 | 1 | 1 | 1 | 0 |
| admin | 77 | 53 | 3 | 31 | 48 | 2 | 1 | 1 | 0 |

**تحلیل کلیدی:**
- **صفر 5xx غیرمنتظره** (۵۰۳×۳ همه = `POST /api/classroom/attendance/events` fail-closed قبل از auth — ثبت‌شده به‌عنوان B-41-01) · **صفر `net-error`** · **صفر نشت بین‌نقشی** (`student` هیچ 200 روی مسیر admin ندارد؛ `anon` فقط 18×200 که همه سلامت/عمومی/OTP/guest-start است).
- **`429×1` در هر persona:** `POST /api/support/guest/start` — rate-limit گفتگوی مهمان **کارا** ✓.
- **`409`:** `POST /api/club/spin` cooldown (student1+admin1) و `PUT /api/admin/club/config` قفل خوش‌بینانه (admin1) — **درست**.
- **`401×3` هر دو نقش احرازشده:** فقط `GET/POST /api/support/guest/threads/*` (توکن گفتگوی جدا، بدون آن «گفتگو منقضی شده») — **درست**.
- **`403`ها:** مسیرهای نقش مقابل (student روی admin، admin روی مسیرهای non-admin مانند پنل مدرس/خانواده درست‌کاری) — **درست**.
- سناریوهای «بدون توکن / توکن نامعتبر / نقش نامناسب / ورودی ناقص / نوع نامعتبر / خارج از محدوده / دادهٔ ناموجود / تکرار / هم‌زمان / خطای سرویس خارجی» در این پاکسازی + باتری E2E + unit پوشش داده شده‌اند (جزئیات در `06` و `04`).

## ماتریس کامل ۲۱۸ مسیر × ۳ persona

| # | متد+مسیر | anon | student | admin | توضیح |
|---|---|---|---|---|---|
| 1 | DELETE `/api/admin/chat/bans/:uid` | 401 | 403 | 200 |  |
| 2 | DELETE `/api/chats/:id/messages/:messageid` | 401 | 404 | 404 |  |
| 3 | DELETE `/api/templates/:id` | 401 | 403 | 200 |  |
| 4 | GET `/api/admin/affiliates` | 401 | 403 | 200 |  |
| 5 | GET `/api/admin/analytics` | 401 | 403 | 200 |  |
| 6 | GET `/api/admin/audit` | 401 | 403 | 200 |  |
| 7 | GET `/api/admin/blog` | 401 | 403 | 200 |  |
| 8 | GET `/api/admin/chat/bans` | 401 | 403 | 200 |  |
| 9 | GET `/api/admin/chat/moderation` | 401 | 403 | 200 |  |
| 10 | GET `/api/admin/chat/reports` | 401 | 403 | 200 |  |
| 11 | GET `/api/admin/chat/rooms` | 401 | 403 | 200 |  |
| 12 | GET `/api/admin/club` | 401 | 403 | 200 |  |
| 13 | GET `/api/admin/club/sessions` | 401 | 403 | 200 |  |
| 14 | GET `/api/admin/earnings` | 401 | 403 | 200 |  |
| 15 | GET `/api/admin/integrations` | 401 | 403 | 200 |  |
| 16 | GET `/api/admin/payments` | 401 | 403 | 200 |  |
| 17 | GET `/api/admin/readiness` | 401 | 403 | 200 |  |
| 18 | GET `/api/admin/refunds` | 401 | 403 | 200 |  |
| 19 | GET `/api/admin/reviews` | 401 | 403 | 200 |  |
| 20 | GET `/api/admin/shop` | 401 | 403 | 200 |  |
| 21 | GET `/api/admin/support` | 401 | 403 | 200 |  |
| 22 | GET `/api/admin/support/:id` | 401 | 403 | 404 |  |
| 23 | GET `/api/admin/support/guests` | 401 | 403 | 200 |  |
| 24 | GET `/api/admin/support/guests/:id` | 401 | 403 | 404 |  |
| 25 | GET `/api/admin/support/workflow/:kind/:id` | 401 | 403 | 400 |  |
| 26 | GET `/api/admin/teaching` | 401 | 403 | 200 |  |
| 27 | GET `/api/affiliate` | 401 | 200 | 200 |  |
| 28 | GET `/api/auth/me` | 200 | 200 | 200 |  |
| 29 | GET `/api/blog` | 200 | 200 | 200 |  |
| 30 | GET `/api/blog/:slug` | 404 | 404 | 404 |  |
| 31 | GET `/api/blog/feed` | 200 | 200 | 200 |  |
| 32 | GET `/api/bookings/mine` | 401 | 200 | 200 |  |
| 33 | GET `/api/bookings/track/:code` | 401 | 400 | 400 |  |
| 34 | GET `/api/calendar` | 401 | 200 | 200 |  |
| 35 | GET `/api/chats` | 401 | 200 | 200 |  |
| 36 | GET `/api/chats/:id` | 401 | 404 | 404 |  |
| 37 | GET `/api/classes` | 200 | 200 | 200 |  |
| 38 | GET `/api/classes/:id` | 404 | 404 | 404 |  |
| 39 | GET `/api/classes/:id/schedule` | 404 | 404 | 404 |  |
| 40 | GET `/api/classroom/:id/attendance` | 401 | 404 | 404 |  |
| 41 | GET `/api/club` | 401 | 200 | 200 |  |
| 42 | GET `/api/club/academic` | 401 | 200 | 200 |  |
| 43 | GET `/api/club/catalog` | 200 | 200 | 200 |  |
| 44 | GET `/api/club/league` | 401 | 200 | 200 |  |
| 45 | GET `/api/club/publications` | 401 | 200 | 403 |  |
| 46 | GET `/api/club/sessions` | 401 | 200 | 200 |  |
| 47 | GET `/api/contact-messages` | 401 | 403 | 200 |  |
| 48 | GET `/api/earnings` | 401 | 200 | 200 |  |
| 49 | GET `/api/editor/media` | 401 | 403 | 200 |  |
| 50 | GET `/api/editor/media/:id` | 404 | 404 | 404 |  |
| 51 | GET `/api/events` | 401 | 200 | 200 |  |
| 52 | GET `/api/family` | 401 | 200 | 403 |  |
| 53 | GET `/api/finance/mine` | 401 | 200 | 200 |  |
| 54 | GET `/api/friendly` | 401 | 200 | 200 |  |
| 55 | GET `/api/health` | 200 | 200 | 200 |  |
| 56 | GET `/api/materials` | 401 | 404 | 404 |  |
| 57 | GET `/api/materials/:id/download` | 401 | 404 | 404 |  |
| 58 | GET `/api/materials/mine` | 401 | 200 | 200 |  |
| 59 | GET `/api/materials/sessions` | 401 | 200 | 200 |  |
| 60 | GET `/api/notifications` | 401 | 200 | 200 |  |
| 61 | GET `/api/pages` | 401 | 403 | 200 |  |
| 62 | GET `/api/pages/:slug` | 200 | 200 | 200 |  |
| 63 | GET `/api/pages/:slug/versions` | 401 | 403 | 200 |  |
| 64 | GET `/api/pages/:slug/versions/:vid` | 401 | 403 | 404 |  |
| 65 | GET `/api/pages/public-index` | 200 | 200 | 200 |  |
| 66 | GET `/api/panel/overview` | 401 | 200 | 200 |  |
| 67 | GET `/api/panel/student` | 401 | 200 | 403 |  |
| 68 | GET `/api/panel/teacher` | 401 | 403 | 403 |  |
| 69 | GET `/api/parent/students/:id` | 401 | 403 | 403 |  |
| 70 | GET `/api/payments/:id` | 401 | 404 | 404 |  |
| 71 | GET `/api/payments/callback/:id` | 404 | 404 | 404 |  |
| 72 | GET `/api/profile` | 401 | 200 | 200 |  |
| 73 | GET `/api/promotions/home` | 200 | 200 | 200 |  |
| 74 | GET `/api/refunds/mine` | 401 | 200 | 200 |  |
| 75 | GET `/api/schedule/mine` | 401 | 200 | 200 |  |
| 76 | GET `/api/search/suggestions` | 200 | 200 | 200 |  |
| 77 | GET `/api/shop/orders` | 401 | 200 | 200 |  |
| 78 | GET `/api/shop/products` | 200 | 200 | 200 |  |
| 79 | GET `/api/support/articles` | 200 | 200 | 200 |  |
| 80 | GET `/api/support/guest/threads/:id` | 401 | 401 | 401 |  |
| 81 | GET `/api/support/info` | 200 | 200 | 200 |  |
| 82 | GET `/api/support/threads` | 401 | 200 | 200 |  |
| 83 | GET `/api/support/threads/:id` | 401 | 404 | 404 |  |
| 84 | GET `/api/teacher/application` | 401 | 403 | 403 |  |
| 85 | GET `/api/teacher/onboarding` | 401 | 403 | 403 |  |
| 86 | GET `/api/teacher/schedule/classes` | 401 | 403 | 403 |  |
| 87 | GET `/api/teacher/teaching-details` | 401 | 403 | 403 |  |
| 88 | GET `/api/teachers` | 200 | 200 | 200 |  |
| 89 | GET `/api/teachers/:id` | 404 | 404 | 404 |  |
| 90 | GET `/api/teachers/:id/availability` | 404 | 404 | 404 |  |
| 91 | GET `/api/teachers/:id/reviews` | 200 | 200 | 200 |  |
| 92 | GET `/api/teachers/by-area` | 400 | 400 | 400 |  |
| 93 | GET `/api/teachers/distribution` | 200 | 200 | 200 |  |
| 94 | GET `/api/teachers/suggestions` | 200 | 200 | 200 |  |
| 95 | GET `/api/templates` | 401 | 403 | 200 |  |
| 96 | GET `/api/testimonials` | 200 | 200 | 200 |  |
| 97 | GET `/api/wallet` | 401 | 200 | 200 |  |
| 98 | POST `/api/admin/affiliates/:id/review` | 401 | 403 | 400 |  |
| 99 | POST `/api/admin/blog` | 401 | 403 | 400 |  |
| 100 | POST `/api/admin/chat/bans` | 401 | 403 | 400 |  |
| 101 | POST `/api/admin/chat/bans/:uid/unban` | 401 | 403 | 200 |  |
| 102 | POST `/api/admin/chat/reports/:id/resolve` | 401 | 403 | 400 |  |
| 103 | POST `/api/admin/chat/rooms` | 401 | 403 | 400 |  |
| 104 | POST `/api/admin/chat/rooms/:id/invitations` | 401 | 403 | 404 |  |
| 105 | POST `/api/admin/chat/rooms/:id/invitations/:uid/revoke` | 401 | 403 | 404 |  |
| 106 | POST `/api/admin/chat/rooms/:id/members/:uid/remove` | 401 | 403 | 404 |  |
| 107 | POST `/api/admin/club/activities` | 401 | 403 | 400 |  |
| 108 | POST `/api/admin/club/chat/:id/approve` | 401 | 403 | 400 |  |
| 109 | POST `/api/admin/club/claims/:id/fulfill` | 401 | 403 | 400 |  |
| 110 | POST `/api/admin/club/sessions/:id/verify` | 401 | 403 | 400 |  |
| 111 | POST `/api/admin/earnings/settle` | 401 | 403 | 200 |  |
| 112 | POST `/api/admin/earnings/terms` | 401 | 403 | 400 |  |
| 113 | POST `/api/admin/refunds/:id/review` | 401 | 403 | 400 |  |
| 114 | POST `/api/admin/reviews/:id/review` | 401 | 403 | 400 |  |
| 115 | POST `/api/admin/schedule/:id/proposals` | 401 | 403 | 400 |  |
| 116 | POST `/api/admin/schedule/batches` | 401 | 403 | 400 |  |
| 117 | POST `/api/admin/shop/orders/:id/address` | 401 | 403 | 404 |  |
| 118 | POST `/api/admin/shop/orders/:id/review` | 401 | 403 | 400 |  |
| 119 | POST `/api/admin/shop/products` | 401 | 403 | 400 |  |
| 120 | POST `/api/admin/support/:id/reopen` | 401 | 403 | 404 |  |
| 121 | POST `/api/admin/support/:id/reply` | 401 | 403 | 404 |  |
| 122 | POST `/api/admin/support/articles` | 401 | 403 | 400 |  |
| 123 | POST `/api/admin/support/guests/:id/reply` | 401 | 403 | 404 |  |
| 124 | POST `/api/admin/support/heartbeat` | 401 | 403 | 200 |  |
| 125 | POST `/api/admin/support/workflow/:kind/:id/assign` | 401 | 403 | 400 |  |
| 126 | POST `/api/admin/teaching/applications/:id/review` | 401 | 403 | 400 |  |
| 127 | POST `/api/admin/teaching/occurrences` | 401 | 403 | 400 |  |
| 128 | POST `/api/admin/teaching/occurrences/:id/cancel` | 401 | 403 | 404 |  |
| 129 | POST `/api/admin/withdrawals/:id/bank-details` | 401 | 403 | 404 |  |
| 130 | POST `/api/admin/withdrawals/:id/review` | 401 | 403 | 400 |  |
| 131 | POST `/api/affiliate/apply` | 401 | 400 | 400 |  |
| 132 | POST `/api/affiliate/attribute` | 401 | 400 | 403 |  |
| 133 | POST `/api/auth/logout` | — | — | — | — |
| 134 | POST `/api/auth/logout-all` | — | — | — | — |
| 135 | POST `/api/auth/otp/request` | 400 | 400 | 400 |  |
| 136 | POST `/api/auth/otp/verify` | 400 | 400 | 400 |  |
| 137 | POST `/api/auth/refresh` | 401 | 200 | 200 |  |
| 138 | POST `/api/bookings` | 401 | 400 | 400 |  |
| 139 | POST `/api/bookings/:id/refunds` | 401 | 400 | 400 |  |
| 140 | POST `/api/bookings/quote` | 400 | 400 | 400 |  |
| 141 | POST `/api/callback` | 400 | 400 | 400 |  |
| 142 | POST `/api/chats/:id/ban` | 401 | 404 | 404 |  |
| 143 | POST `/api/chats/:id/invitation` | 401 | 400 | 400 |  |
| 144 | POST `/api/chats/:id/join` | 401 | 403 | 403 |  |
| 145 | POST `/api/chats/:id/leave` | 401 | 404 | 404 |  |
| 146 | POST `/api/chats/:id/messages` | 401 | 404 | 404 |  |
| 147 | POST `/api/chats/:id/messages/:messageid/react` | 401 | 404 | 404 |  |
| 148 | POST `/api/chats/:id/messages/:messageid/report` | 401 | 404 | 404 |  |
| 149 | POST `/api/chats/:id/read` | 401 | 404 | 404 |  |
| 150 | POST `/api/chats/:id/typing` | 401 | 404 | 404 |  |
| 151 | POST `/api/chats/:id/unban` | 401 | 404 | 404 |  |
| 152 | POST `/api/chats/:room/messages/:id/like` | 401 | 404 | 404 |  |
| 153 | POST `/api/classroom/:id/join` | 401 | 404 | 404 |  |
| 154 | POST `/api/classroom/attendance/events` | 503 | 503 | 503 |  |
| 155 | POST `/api/club/academic` | 401 | 403 | 403 |  |
| 156 | POST `/api/club/notifications/read` | 401 | 200 | 200 |  |
| 157 | POST `/api/club/publications/:id/consent` | 401 | 400 | 403 |  |
| 158 | POST `/api/club/referrals/accept` | 401 | 400 | 400 |  |
| 159 | POST `/api/club/rewards/:id/claim` | 401 | 400 | 400 |  |
| 160 | POST `/api/club/spin` | 401 | 409 | 409 |  |
| 161 | POST `/api/club/surveys` | 401 | 400 | 400 |  |
| 162 | POST `/api/contact` | 400 | 400 | 400 |  |
| 163 | POST `/api/earnings/bookings/:id/terms` | 401 | 403 | 403 |  |
| 164 | POST `/api/earnings/terms/accept` | 401 | 403 | 403 |  |
| 165 | POST `/api/editor/media` | 401 | 403 | 400 |  |
| 166 | POST `/api/family/accept` | 401 | 403 | 403 |  |
| 167 | POST `/api/family/invitations` | 401 | 400 | 403 |  |
| 168 | POST `/api/family/invitations/:id/revoke` | 401 | 404 | 403 |  |
| 169 | POST `/api/family/links/:id/revoke` | 401 | 400 | 400 |  |
| 170 | POST `/api/friendly` | 401 | 400 | 403 |  |
| 171 | POST `/api/friendly/:id/invitations` | 401 | 404 | 403 |  |
| 172 | POST `/api/friendly/:id/invitations/:invite/revoke` | 401 | 404 | 404 |  |
| 173 | POST `/api/friendly/:id/leave` | 401 | 404 | 404 |  |
| 174 | POST `/api/friendly/:id/pay` | 401 | 400 | 403 |  |
| 175 | POST `/api/friendly/invitations/accept` | 401 | 400 | 403 |  |
| 176 | POST `/api/materials/:id/revoke` | 401 | 404 | 404 |  |
| 177 | POST `/api/materials/:occurrenceid` | 401 | 403 | 403 |  |
| 178 | POST `/api/notifications/:id/cancel` | 401 | 200 | 200 |  |
| 179 | POST `/api/notifications/:id/dismiss` | 401 | 404 | 404 |  |
| 180 | POST `/api/notifications/:id/read` | 401 | 200 | 200 |  |
| 181 | POST `/api/notifications/read-all` | 401 | 200 | 200 |  |
| 182 | POST `/api/pages/:slug/publish` | 401 | 403 | 404 |  |
| 183 | POST `/api/pages/:slug/unpublish` | 401 | 403 | 404 |  |
| 184 | POST `/api/pages/:slug/versions` | 401 | 403 | 404 |  |
| 185 | POST `/api/pages/:slug/versions/:vid/restore` | 401 | 403 | 404 |  |
| 186 | POST `/api/pages/from-template` | 401 | 403 | 400 |  |
| 187 | POST `/api/questions` | 401 | 400 | 400 |  |
| 188 | POST `/api/schedule/proposals/:id/respond` | 401 | 400 | 400 |  |
| 189 | POST `/api/shop/orders` | 401 | 400 | 400 |  |
| 190 | POST `/api/shop/orders/:id/cancel` | 401 | 404 | 404 |  |
| 191 | POST `/api/shop/orders/:id/return` | 401 | 400 | 400 |  |
| 192 | POST `/api/support/guest/start` | 429 | 429 | 429 |  |
| 193 | POST `/api/support/guest/threads/:id/escalate` | 401 | 401 | 401 |  |
| 194 | POST `/api/support/guest/threads/:id/messages` | 401 | 401 | 401 |  |
| 195 | POST `/api/support/threads` | 401 | 200 | 200 |  |
| 196 | POST `/api/support/threads/:id/escalate` | 401 | 404 | 404 |  |
| 197 | POST `/api/support/threads/:id/messages` | 401 | 404 | 404 |  |
| 198 | POST `/api/teacher/application` | 401 | 403 | 403 |  |
| 199 | POST `/api/teacher/course-requests` | 401 | 403 | 403 |  |
| 200 | POST `/api/teacher/onboarding/submit` | 401 | 403 | 403 |  |
| 201 | POST `/api/teacher/reviews/:id/reply` | 401 | 403 | 403 |  |
| 202 | POST `/api/teacher/schedule/occurrences` | 401 | 403 | 403 |  |
| 203 | POST `/api/teacher/schedule/occurrences/:id/cancel` | 401 | 403 | 403 |  |
| 204 | POST `/api/templates` | 401 | 403 | 400 |  |
| 205 | POST `/api/wallet/charge` | 401 | 400 | 400 |  |
| 206 | POST `/api/withdrawals` | 401 | 400 | 400 |  |
| 207 | PUT `/api/admin/blog/:id` | 401 | 403 | 400 |  |
| 208 | PUT `/api/admin/chat/moderation` | 401 | 403 | 400 |  |
| 209 | PUT `/api/admin/club/config` | 401 | 403 | 409 |  |
| 210 | PUT `/api/admin/integrations/:service` | 401 | 403 | 400 |  |
| 211 | PUT `/api/admin/support/articles/:id` | 401 | 403 | 400 |  |
| 212 | PUT `/api/admin/teaching/agreement` | 401 | 403 | 400 |  |
| 213 | PUT `/api/chats/:id/settings` | 401 | 404 | 404 |  |
| 214 | PUT `/api/club/profile` | 401 | 400 | 400 |  |
| 215 | PUT `/api/pages/:slug` | 401 | 403 | 400 |  |
| 216 | PUT `/api/profile` | 401 | 200 | 200 |  |
| 217 | PUT `/api/teacher/onboarding` | 401 | 403 | 403 |  |
| 218 | PUT `/api/teacher/teaching-details` | 401 | 403 | 403 |  |

**منطق status در جدول:** عدد = شمارش probe همان persona؛ خالی (`—`) = اجرا نشده/نامرتبط. هر `200` در `student`/`admin` فقط روی مسیرهای همان نقش است.
