# STAGE 6.3 — Parent Security

Result: **Verified by tests (positive and negative). Relationship model reviewed; no code change was required.**

## Relationship model (existing, reviewed)
1. A parent role is never self-selected (Stage 5). The role is set by an administrator in the DB.
2. The link is created only by a **student**: `POST /api/family/invitations` (role `student`, explicit `consent: true`, 1–3 scopes from `schedule|reports|files`, 30-minute expiry, rate-limited to 10 per hour, previous open invitations revoked).
3. The invitation token is random, stored only as a digest, single-use, and checked for expiry and revocation on accept.
4. The parent accepts: `POST /api/family/accept` (role `parent`), which creates an active `parent_links` row with the invitation's scopes.
5. Child data: `GET /api/parent/students/:id` (role `parent`) requires an **active link** for that exact `(parent_id, student_id)`. Without it: 404. Schedule and reports are returned only when the link's scopes include them.
6. Revocation: `POST /api/family/links/:id/revoke` by either party (student or parent) with a version check; access ends immediately.

## Test results (new, real server)
`backend/tests/stage6-parent.test.js` — 7 tests, all pass:

| Case | Expected | Result |
|---|---|---|
| Positive: student invitation → parent accepts → reads the linked child | 201, then 200 | pass |
| Token replay by a second parent | 409 | pass |
| Student or teacher tries to accept | 403 | pass |
| Expired invitation (expiry forced in DB), revoked invitation | 409 | pass |
| Forged child id (unlinked), non-numeric id, anonymous request | 404, 404, 401 | pass |
| Reports-only scope: response carries only `reports`, `occurrences` is `[]` | exact payload | pass |
| Unrelated parent revokes a link | 404; link still active; linked parent revokes → 200 → access 404 | pass |
| Parent creates invitation; parent sees invitation list; no consent; unknown scope | 403; `[]`; 400; 400 | pass |

Also covered by Stage 5 (`stage5-security.test.js`): self-selected parent denied, real parent without link gets 404, student denied the parent record.

## Gaps and limits (not claimed as complete)
- **Direct-object tampering** is covered for the parent-student read and revoke routes. Other endpoints that accept student identifiers and are used by parents (for example class or chat views through the family scope) were not individually tested here. Stage 7 tests cover those where the UI consumes them.
- **Student-side revoke of an active link** uses the same revoke route (tested for the parent path only).
- **Parent-child data in `/api/panel/student`:** the route allows `parent`, so a parent can call the student panel endpoint. The overview returns the caller's own record (parent id), not the child's. Verified by reading `backend/src/modules/panel/index.js:93-94` (`uid = req.user.id`): the response is the caller's own record. Not tested as its own case. Owner should confirm this is intended.
