# Stage 6.1 — Legacy Account Decisions

Read-only audit (`backend/scripts/audit-accounts.js`) on disposable copies only. Production data was not accessed or changed.

- Fresh copy: `/tmp/s61/copy-fresh` (built from the production fixture gate, empty).
- Migrated copy: `/tmp/s61/copy-migrated` (development fixtures plus relationship inserts, representing an existing install).
- Output: `/tmp/s61/audit-fresh.json`, `/tmp/s61/audit-migrated.json`, `/tmp/s61/audit-fresh-rebuild.json`.
- Mobile numbers are masked in the audit. Audit rows lead with user ID, because masked numbers collide.

## Results

| Item | Fresh copy | Migrated copy |
|---|---|---|
| Users by role | none | student 4, teacher 5, parent 3, admin 1 |
| Administrators | 0 | 1 (id 10, placeholder mobile) |
| Placeholder accounts | 0 | 4 (ids 1, 2, 3, 10) |
| Teachers (application status / capability) | none | id 2 placeholder: none / blocked; id 11: pending / blocked; id 12: rejected / blocked; id 13: approved / allowed; id 14: none / blocked |
| Parents and links | none | 3 parents; 2 active links |
| Active sessions | 0 | 3 (one held by unapproved teacher 11; one by approved teacher 13; one other) |
| Invitations | 0 | 1 expired, unused |
| Relationship issues | none | `active_link_student_missing_or_not_student` (parent link to student id 999999, which does not exist); `unapproved_teacher_with_active_session` (teacher 11) |
| Seed residue | none | `MEHR05` 1; opening wallet row 1; settlements 3; sample teachers 7; sample classes 5; sample reviews 3 |

## Decisions

1. **Unapproved teachers are preserved.** Teacher 11 (pending), 12 (rejected), 14 (none), and placeholder 2 keep their data. No bulk deletion or demotion. Owner decision (4) applies.
2. **Unapproved teachers are blocked from capabilities.** Enforced in code (see below). Their existing sessions are not revoked by this stage. Teacher 11's active session is flagged, not terminated. Revoking it is an owner action.
3. **Parent link to non-existent student 999999** is flagged, not deleted. Deleting a relationship is a data action; it stays with the owner.
4. **The expired, unused invitation** is left as is. It is already non-usable (expiry is enforced at acceptance).
5. **Placeholder administrator (id 10) and placeholder accounts** are refused at sign-in and session checks. Their rows remain, as in `STAGE6.1-PRODUCTION-SEED-AUDIT.md`.

## Teacher capability enforcement

- 13 `requireRole('teacher')` sites exist in the backend.
- Automated, table-driven test (`stage6-teacher-policy`, 10 routes): every teacher-capability route refuses a role-only teacher with 403 `TEACHER_NOT_APPROVED`.
- Gaps found and closed in this stage:
  - `POST /api/withdrawals` (teacher source) had no approval gate (`commerce/earnings.js`). Closed. Mutation check: removing the gate fails 1 test.
  - `POST /api/materials/:id/revoke` had no approval gate (`education/materials.js`). Closed. Mutation check: removing the gate fails 1 test.
- Onboarding is deliberately outside the gate and stays reachable for role-only applicants (automated test in `stage6-teacher-policy`). The three onboarding routes are excluded from the 10-route table on purpose.
- Approved teachers pass the gate (automated test).

## Status

- Implemented and automated-test verified: teacher gates, onboarding reachability, approval-table test.
- Runtime verified on disposable copies: audit output above.
- Owner action required: decide on teacher 11's active session, the orphan parent link, and the placeholder administrator row in existing installs.
