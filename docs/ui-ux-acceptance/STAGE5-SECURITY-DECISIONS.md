# STAGE 5 — Security Decisions (role assignment, sessions, direct API)

## Decision D-1 (implemented, fail-closed): self-selected teacher or parent role
**Decision:** Public sign-up always creates a `student`. A teacher role is granted only by staff approval of a complete onboarding submission. Parent role is never self-granted through any public path. Body role fields are ignored.

### Code changes
| File | Change | Why |
|------|--------|-----|
| `backend/src/modules/auth/index.js` | OTP verify no longer reads `role` from the body; new users are inserted with `role='student'`. | Previously the body `role` was accepted (`student`/`teacher`/`parent`), letting any new account self-select teacher or parent. |
| `backend/src/modules/scheduling/index.js` | Staff approval (`POST /api/admin/teaching/applications/:id/review`, status `approved`) runs `UPDATE users SET role='teacher' WHERE id=? AND role='student'` inside the same transaction, and audits `user.role-changed` (`from:'student', to:'teacher', reason:'teacher-approval'`). | Teacher role now comes only from approval. The `role='student'` guard means admin or parent roles are never overwritten. |
| `backend/src/modules/scheduling/onboarding.js` | `GET/PUT /api/teacher/onboarding` and `POST /api/teacher/onboarding/submit` accept `teacher` **or** `student` (applicant). Still owner-scoped (`req.user.id`). | Applicants are students until approved; without this they cannot submit an application at all. Parents are still refused (403). |
| `frontend/src/app/(student)/panel/teacher-application/page.tsx` (new) | Renders the existing `TeacherApplication` view inside the student panel layout. | `(teacher)/layout` redirects students to `/panel`, so applicants had no route. Existing `/teacher/application` remains for approved teachers. |

### Product decisions still open (fail-closed in this stage)
1. **Existing self-selected teacher accounts** (created before this change with `role='teacher'` and no approved `teacher_accounts` row) keep teacher routes. Teacher routes are gated by `role` only. Fixing this requires a data decision (audit then demote or require approval). **Not migrated.** Suggested owner audit query (read-only, not run against production):
   `SELECT u.id, u.created_at FROM users u LEFT JOIN teacher_accounts t ON t.user_id=u.id WHERE u.role='teacher' AND (t.status IS NULL OR t.status!='approved');`
2. **No navigation entry** to `/panel/teacher-application` in the student nav. The route is reachable only by URL. Adding a nav item is a product/UI decision and was not made.
3. **Role change via admin**: no admin route changes roles, and none was added.

## Adversarial tests added
Files: `backend/tests/stage5-security.test.js` (9 tests, real `server.js`, isolated temp data dir, synthetic users, `devCode` only outside production) and `backend/tests/stage5-approval.test.js` (5 tests, real scheduling module, in-memory fixture).

| Required case | Test |
|---|---|
| Forged role in OTP body (teacher/parent/admin) | "OTP sign-up ignores any body role; new accounts are always students" |
| Forged role/teacher/admin fields in profile update | "profile update cannot write role, teacher or admin fields" |
| Self-selected teacher hitting teacher or admin APIs directly | "self-selected student is denied teacher-only and admin routes at the API" (7 routes, all 403) |
| Self-selected parent hitting parent-child records | "self-selected parent is denied parent-child records" |
| Real parent with no link; student on parent record | "a real parent with no active link gets 404 …" and student → 403 |
| Old session after role change (promotion and demotion) | "old session follows the database role immediately" (same cookie: 403 → 400 on promotion, → 403 on demotion) |
| Refresh of old token after role change | "refresh with an old refresh token after role change …" (rotated session has DB role; replay → 401 and session revoked by reuse detection) |
| Unauthorized or long-lived SSE | "realtime SSE: anonymous refused (401) and five-stream cap (6th → 429)" |
| Earnings of another user | "student earnings view exposes no teacher or affiliate rows belonging to others" |
| Approval-driven promotion only | Five approval tests: parent cannot onboard (403); approval promotes exactly once and audits; rejected stays student; approval never overwrites `parent`; only admin can review |

Not covered by an automated test in this stage: class management routes for a self-selected teacher beyond `club/academic` and course-requests; student-data routes beyond the parent-child endpoint; SSE event-content isolation; and a live-database migration. These are listed in the API contract results as not verified.

## Test results (this stage)
- `node --test tests/stage5-security.test.js`: 9/9 pass.
- `node --test tests/stage5-approval.test.js`: 5/5 pass.
- Full backend `npm test`: **143/143 pass** at the time of the security change (118 baseline + 11 Stage 4 + 9 Stage 5 security + 5 Stage 5 approval). After the course-request workflow was added: **148/148** (see STAGE5-FINAL-VERDICT.md).

## Bugs found by the new tests and fixed in tests (not weakened)
- SSE test cancelled streams immediately, so the cap was never held. Corrected to hold five open streams.
- Refresh replay test assumed a `user` field in the refresh response (not present). Corrected to check role via `/auth/me`. Reuse detection revoked the session, which is the designed behavior; the assertion now expects that.

## Items not changed (explicitly)
- No change to CSP, rate limits, cookies, OTP generation, or audit logging.
- No real SMS; `devCode` appears only when not in production (existing behavior).
