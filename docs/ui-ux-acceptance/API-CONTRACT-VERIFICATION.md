# API contract verification (Stage 4)

Method: real `backend/src/server.js` loaded against a temporary `NIMKAT_DATA_DIR`, `NIMKAT_AUTO_LISTEN=false`, synthetic users created through the real OTP endpoints (dev code only in non-production), and cross-user checks. Test file: `backend/tests/stage4-contracts.test.js` (11 tests, all passing). Full backend suite: 129/129.

## Verified contracts

| Endpoint | Method | Request | Response (verified) | Auth / role | Test | Result |
|---|---|---|---|---|---|---|
| `/api/wallet/charge` | POST | `{amount:int 10000–100000000, idempotencyKey:[a-zA-Z0-9_-]{16,100}}` | 503 when gateway unconfigured (no intent row). Replay: `{payment:{id,bookingId,purpose,amountRial,amount,status,redirectUrl,reference,createdAt}}` | Authenticated, CSRF on write, origin guard | 1, 2, 3 | PASS |
| `/api/wallet` | GET | none | `{balanceRial, balance}` | Authenticated | 1, 3, 10 | PASS |
| `/api/classroom/:id/join` | POST | none | 403/404/409 without a seat; `{url}` only with a seat, window, and allowlisted HTTPS host | Authenticated, participant check | 5 (+ services.test.js) | PASS |
| `/api/panel/overview` | GET | none | `{user:{id,name,role,…}, upcoming[], notifications[], profileCompletion, wallet, club, stats}` with no `user.mobile` and no phone number anywhere | Authenticated, own data only | 4, 10 | PASS (fixed IMP-19) |
| `/api/teacher/course-requests` | POST | `{name 2–150, subject 2–100, start, duration, min_max, price_range ≤200, sessions int 0–200, submit bool}` | `{ok:true,status:'draft'|'pending'}`; 400 for invalid; 403 without approved linked profile | Role `teacher` + approved profile | 6, 7 | PASS (fixed IMP-17) |
| `/api/earnings` | GET | none | `{teacherBalance, affiliateBalance, terms, earnings[], pendingTerms}`; teacher rows `{booking_id,occurrence_id,gross_rial,teacher_rial,created_at}`; affiliate rows `{booking_id,occurrence_id,affiliate_rial,created_at}` | Authenticated, own rows only | 8, 10 | PASS (fixed IMP-18) |
| `/api/teachers/:id/reviews` | GET | none | `{reviews[], hasMore, summary:{count,average,verifiedSessions,verifiedStudents}}`. Empty when unknown or not approved. Published, consented survey data only | Public, `no-store` | 9 | PASS |
| `/api/chats` | GET | none | `{chats,invitations,available}` | Authenticated | 11 | PASS |
| `/api/chats/:id` | GET | `?before,q` | `{chat,messages,members,settings,hasMore,closed}`; members have no phone | Membership required (404 otherwise) | 11 | PASS |
| `/api/chats/:id/messages` | POST | `{text ≤4000, clientId [a-zA-Z0-9_-]{16,100}}` | `{ok,message}`; same clientId+text is idempotent; same clientId+different text 409 | Membership, rate limit 60/min | 11 | PASS |
| `/api/chats/:id/messages/:mid/like` | POST | `{liked:bool}` | `{likes}`; self-like refused | Membership, room not closed | code read (club/index.js:80) | PASS (code) |
| `/api/admin/chat/rooms` | POST | `{title, userIds[], kind group|private, classEndsAt}` | `{id}` | `admin` only (403 otherwise) | 11 | PASS |
| `/api/club/academic` | GET | none | `{indicators, reports[]}` own only | Authenticated | club.test.js (existing) | PASS (existing suite) |
| `/api/auth/otp/request` | POST | `{mobile 09XXXXXXXXX}` | `{ok, expires_in, retry_after, max_attempts}`; `devCode` only when `NODE_ENV !== 'production'` | Public; rate-limited per IP and per mobile; 60 s cooldown | auth.test.js (existing) | PASS for controls; see decision D-1 |
| `/api/auth/otp/verify` | POST | `{mobile, code 5 digits, role}` | `{ok,user}` and HttpOnly cookies | Public; 5 attempts; 2-minute TTL | auth.test.js (existing) | PASS for controls; **D-1 open** |

## Mismatches found and resolved

- `/api/teacher/course-requests` accepted any input. Now validated (IMP-17).
- Settlement rows exposed another user's `affiliate_uid` to the teacher (IMP-18).
- Overview payload contained the caller's phone number, which the UI never used (IMP-19).
- Teacher review reply endpoint `/api/teacher/reviews/:id/reply` writes to the legacy `reviews` table. Public review data comes from `survey_publications`. The reply therefore cannot reach any real published review. Status: BLOCKED (see decisions doc).

## Contracts not re-tested this stage

Admin-side finance, shop, refunds, editor, parent, and most of the club catalog. They are covered by the existing suite where noted, or STATIC only in the route inventory.
