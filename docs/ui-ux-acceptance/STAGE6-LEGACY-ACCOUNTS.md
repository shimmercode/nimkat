# STAGE 6.2 — Legacy Teacher and Parent Accounts

Result: **Policy defined and enforced in code (fail-closed). Data disposition is an owner decision. No user data deleted.**

## Inventory method
`backend/scripts/audit-accounts.js` (read-only). Run on disposable databases in tests. Output masks mobile numbers (`0912***01`). It has NOT been run against any production database (no access).

Reported groups:
- `teacher_role_without_approval`: role `teacher` and no `approved` application (includes `none`, `pending`, `rejected`).
- `parent_role`: all parent accounts.
- `default_placeholder_accounts`: any placeholder mobile in these roles.
- `admin_role`: all admins, with placeholder flag.

## Policy (defined, now enforced)
| Subject | Rule | Enforcement |
|---|---|---|
| Teacher capability (teacher panel, earnings terms, academic reports, materials upload, course requests, etc.) | Requires role `teacher` AND an `approved` `teacher_accounts` row | `requireRole` in `backend/src/modules/auth/index.js`. Refusal: `403 TEACHER_NOT_APPROVED`. |
| Applicant onboarding (`GET/PUT /api/teacher/onboarding`, submit) | Role `teacher` OR `student`, owner-scoped | Intentionally excluded from the approval check so an unapproved account can still apply. |
| Existing self-selected teacher with no application | No teacher capability; may apply through onboarding | Enforced by the rule above. |
| Rejected or pending application | No teacher capability | Enforced. |
| Existing rows | Never deleted or re-roled automatically | Owner must decide (below). |
| Role change | Takes effect on the next request (role read from DB each time) | Tested (Stage 5 and Stage 6). |

## Test changes (policy change, disclosed)
`backend/tests/stage5-security.test.js` ("old session follows the database role immediately"): the Stage 5 test promoted a student to `teacher` in the DB with no approval and expected a validation error (400). Under the new policy that promotion is refused with `403 TEACHER_NOT_APPROVED`. The test now checks both: role-only → 403 with the code; role plus approved application → 400 (passes the role check). Demotion still → 403. No assertion was removed or weakened; one was made stricter and one expectation was corrected to the policy.

## New tests
`backend/tests/stage6-teacher-policy.test.js` — 3 tests:
1. Teacher-only routes refused for no application, pending, and rejected (panel, earnings terms, academic report), each with `TEACHER_NOT_APPROVED`.
2. Applicant onboarding still reachable for a teacher-role account without approval.
3. Approved teacher reaches the panel (200) and passes the role check (400 validation, not 403).

## Open owner decisions
1. **Existing teacher-role accounts with no approval.** Run `audit-accounts.js` on production. Options: (a) demote to `student` (keeps the user, removes the role value), (b) leave the role but rely on the new gate (current state), (c) manual review per account. This stage implements (b) only.
2. **Parent role of existing accounts.** No automatic change. The parent route checks an active link, so a parent without a link sees nothing. Owner decides whether any `parent` account without a link should be demoted.
3. **Sessions.** Role changes apply on the next request, so a demotion takes effect immediately without forced logout. The owner may still want a `logout-all` for demoted accounts; that is a separate operational step.
4. **Placeholder rows** (`09120000001–3`) are blocked at login (Stage 6.1). Their disposition is part of the seed split (Stage 7.5).

## Verification performed
- Full backend suite: pass (see STAGE6-REGRESSION.md).
- The audit script output was checked on a disposable production-mode database: it correctly listed a seeded teacher and parent placeholder, an inserted teacher without application, and an inserted parent. The DB file hash was unchanged.
