# STAGE 6.4 — LEGACY TEACHER HIDE

Owner decision 1: legacy teachers without an approval application are **hidden** from every public surface. Records are preserved and nothing is deleted.

## Rule

`backend/src/legacy-data-migration.js` → `hiddenTeacherIds`. A teacher profile is publicly visible only when a `teacher_accounts` row for that teacher has `status = 'approved'`. Any other state (no application, pending, rejected, or an orphan) is hidden.

Error handling:
- A missing table is handled per table.
- Any other database error is rethrown. The function does not fail open.

## Public surfaces that call the rule

- Teacher list and teacher detail (`backend/src/server.js`)
- Class list and class detail (`backend/src/server.js`)
- Class schedule (`backend/src/modules/scheduling/index.js`)
- Quote and booking (`backend/src/modules/payments/index.js`); hidden teachers get 404
- Availability (`backend/src/modules/education/availability.js`)
- Reviews (`backend/src/modules/education/reviews.js`)

Approval-gated joins already filtered on `teacher_accounts.status = 'approved'` before this stage: `modules/club`, `modules/commerce/earnings.js`, `modules/classroom`, `modules/education/materials.js`, `modules/chat`, `modules/panel`. They were verified and not changed.

## Tests

- `backend/tests/stage6-4-legacy-hide.test.js`: **6/6 pass**.
- Mutation controls (`/tmp/s64/mut64-results.txt`): 10 HIDE guards removed one at a time, each in a disposable copy. Mutations M1 to M10 covered the approval rule, a fail-open on database fault, schedule, quote/booking, teacher list, teacher detail, class list, class detail, availability and reviews. **10/10 CAUGHT.** The run predates the later auth and runtime changes; the full suite was rerun afterwards.
- Fixture updates: `services.test.js`, `product-recovery.test.js`, `stage6-2-legacy-migration.test.js` and `stage6-3-migration-safety.test.js` now insert an approval row for teachers they expect to be public. Per-file results: 64/64, 3/3, 3/3, 9/9.
- The five other fixtures named in the Stage 6.3 closure (`stage6-3-teacher-visibility`, `stage6-3-booking-visibility`, `stage6-2-teacher-legacy`, `stage6-parent-contract`, `stage5-course-requests`) were **not edited**. They pass unchanged in the full backend run (282/282).

## Inventory (read-only, on a copy)

`backend/scripts/teacher-visibility-inventory.js` was run against a copy of the Stage 6.3 disposable database (`/tmp/s63/invdb`). The source database and WAL hashes were checked before and after and were unchanged.

Result: 10 profiles. Categories: 8 unlinked-no-application (hidden), 1 linked-pending (hidden), 1 linked-rejected (hidden). One orphan approved application (user 960 → teacher 63) has no public effect. Two `teacher` role users have no application (users 2 and 963).

## Known consequences (reported, not bugs)

1. A **fresh development database has zero public teachers and zero public classes**, because the dev seed creates no approved applications. This is the policy outcome. Verified live: `GET /api/teachers` returns `{"teachers":[]}` in development.
2. The homepage static links to `/teachers/1` and `/teachers/2` lead to profiles that are hidden under this rule (404 on a database without approvals). The owner chose KEEP for the homepage and forbade weakening backend rules to fix it. This is expected.
3. No record was deleted, and no ledger, settlement, review, booking or session was altered.

## Verdict for this decision

Implemented and tested in the repository. **Not deployed. No production data was accessed.**
