# STAGE 5 — Route-Level API Contract Results

Companion to `evidence/stage4-route-status.md` (43 rows, revised). This document gives the results by priority area. **Path match alone is not PASS.** Contract evidence means a named backend test exercised the route's method, auth, role, ownership, and error behaviour. No route is accepted at the browser level (BLOCKED).

## Method
- Scanner: `evidence/route-contract-scan.py` regenerated → `evidence/route-contract-scan.json` (43 routes, 0 unmatched, 197 backend registrations). Path-level only.
- Functional evidence: named tests in `backend/tests/` (suite totals in the verdict).

## Results by priority area

| Area | Routes | Contract result | Notes |
|---|---|---|---|
| Money: wallet charge | `/panel/finance` | FUNCTIONAL-BACKEND | Fail-closed without gateway (503, no intent); idempotency replay; 409 on different amount. Wallet never credited locally. |
| Earnings | `/panel/earnings`, `/teacher/earnings`, `/admin/earnings` | FUNCTIONAL-BACKEND | Teacher rows whitelisted, `affiliate_uid` removed; student sees no foreign rows; settlement needs accepted contract and ended attendance (services). |
| Student records | `/panel`, `/panel/profile` | FUNCTIONAL-BACKEND | Overview contains no phone; profile PUT cannot write role/teacher/admin fields. |
| Parent-child | `/parent`, `/panel/family` | FUNCTIONAL-BACKEND | Self-selected parent denied; real parent without link gets 404; student denied parent record; reports-only family permission. |
| Chat and materials | `/panel/chat`, `/teacher/chat`, `/panel/files`, `/teacher/files` | FUNCTIONAL-BACKEND | Membership-scoped, idempotent send, read markers, report/moderation, materials scan and reauthorized download. Group materials and chat attachments: no backend (see Nimchat). |
| Course requests | `/teacher` (submit), `/admin/teaching` | Partly FUNCTIONAL-BACKEND; `/teacher` **FAIL** | Backend workflow implemented and tested (5 tests). Teacher UI does not display decision; no admin UI. |
| Reviews | `/admin/reviews`, `/panel/reviews`, `/teacher` reply | `/admin/reviews` FUNCTIONAL-BACKEND; teacher reply **NOT IMPLEMENTED** | See proposal below. |
| Admin actions | `/admin/*` (12) | 6 FUNCTIONAL-BACKEND, 6 PATH-ONLY | Admin-only enforcement covered by stage4/stage5 tests for chat, teaching, refunds, shop, support, reviews, earnings. |
| Editor persistence | `/editor/home`, `/editor/[slug]` | PATH-ONLY | No functional test in Stage 4/5. Not claimed. |
| Session and role | all protected routes | FUNCTIONAL-BACKEND (suite-level) | Role read from DB each request; refresh rotation and reuse revocation; SSE auth and 5-stream cap. |

Totals (from the route table): 43 routes — 28 FUNCTIONAL-BACKEND, 14 PATH-ONLY, 1 FAIL (`/teacher`). **0 routes PASS.** All browser columns BLOCKED.

## Auth and session contract (backend)
- `POST /api/auth/otp/verify` ignores body `role`; new accounts are students. Stage 5 test.
- `GET /api/auth/me` returns `{user}`; revoked session returns no user.
- `POST /api/auth/refresh` rotates refresh token; replay of an old token → 401 and the session is revoked (reuse detection). Stage 5 test.
- `GET /api/events` (SSE): anonymous → 401; sixth concurrent stream for one user → 429. Stage 5 test.
- Unchanged: CSRF on writes, cookie flags, OTP HMAC and attempt limits, rate limits.

## Teacher review reply — NOT IMPLEMENTED (proposal only)
Current state: `POST /api/teacher/reviews/:id/reply` (`server.js:170`) writes `replied`/`reply` on the **legacy `reviews` table**. Public reviews come from `survey_publications`/`loyalty_surveys` (`education/reviews.js`). A reply therefore never appears publicly. The route has no UI (removed in Stage 3). It must not be treated as a working feature.

Proposal (requires owner approval; not built here):
1. New table `review_replies` (id, publication_review_id UNIQUE, teacher_id, body ≤1000 chars, created_at, updated_at). Additive migration only.
2. `GET /api/teacher/reviews/replyable` — teacher-scoped list of **published** survey reviews for the caller's linked teacher profile that have no reply.
3. `POST /api/teacher/reviews/:publicationReviewId/reply` — checks: caller is the linked teacher of that publication; review is published and not withdrawn; no existing reply (409 on duplicate); body validated.
4. Public `GET /api/teachers/:id/reviews` includes the reply only when present; reviewer identity remains private.
5. No shortcut from legacy `reviews` to survey model. Legacy route to be deprecated or disabled after owner decision.
Tests required before any claim: ownership, unpublished/withdrawn refusal, duplicate, privacy, response contract, frontend display.

## Not verified in this stage
- Browser behaviour for all 43 routes (BLOCKED).
- Loading and empty states per route (not executed in a browser).
- Class-management routes for a self-selected teacher beyond `club/academic` and course requests.
- Student-data routes beyond parent-child and overview.
- SSE event content isolation.
- Routes marked PATH-ONLY in the route table.
