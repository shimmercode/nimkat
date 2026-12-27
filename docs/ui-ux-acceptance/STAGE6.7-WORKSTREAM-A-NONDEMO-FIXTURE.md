# STAGE 6.7 — Workstream A: Non-Demo Approved-Teacher Fixture

## Deliverables (implemented)
- `backend/tests/support/nondemo-fixture.js` — fixture module. Teacher ID **9101**, class ID **9101**, mobile `09190000101`. Inserts an *unapproved* teacher profile and class only; it does **not** create an approved `teacher_accounts` row and does **not** approve anyone.
- `backend/tests/support/nondemo-fixture-cli.js` — CLI for creating the fixture in a disposable DB (`NODE_ENV`, `NIMKAT_E2E_FIXTURES=1`, `NIMKAT_DATA_DIR` required).
- `backend/tests/stage6-7-nondemo-fixture.test.js` — 5 tests, temporary DB only.

## Safety guard (implemented, tested-passed)
`assertDisposableTarget` refuses before touching anything unless all hold: `NODE_ENV` is `test`/`development`; `NIMKAT_E2E_FIXTURES=1`; the data dir is an absolute path; it is not the repository `backend/data`; and it is under the OS temp directory or carries a disposable marker. Refusal cases checked manually and in test 1: production, missing flag, relative path, repo data dir, non-temp unmarked path, undefined path. Demo IDs 1–7 are refused by `insertTeacherAndClass`.

## Approval path (tested-passed)
The fixture teacher is approved only through the real flow: OTP login as a student-role account (role is not read from the request), agreement publish, onboarding draft save, submit with 7 accepted clauses, `attested:true`, and a `submissionKey`, then `POST /api/admin/teaching/applications/:id/review` with `status:'approved'`, `teacherId:9101`, the current `version`, and `profileVerified:true`. No route was added, no approval check was weakened, and no test-only auth bypass was added to runtime code.

## Disclosed deviations and limits
1. **Fixed high IDs (9101/9102), not first-ID or demo IDs.** These are stable IDs in a disposable DB, chosen to avoid seeds (1–7, classes 1–5). The fixture refuses to run if those IDs are occupied by different records. This is a fixed-ID convention, not a first-row assumption; the owner should confirm it is acceptable.
2. **Teacher profile row is inserted directly**, because no route creates a `teachers` profile (recorded in Stage 6.6). The insertion is test-only and disposable; approval itself still goes through the real review.
3. The fixture is **not** wired into any Playwright spec in this stage (see Workstream B).

## Results
| Item | Status | Evidence |
|---|---|---|
| Fixture module + CLI | implemented | files above |
| Safety refusal (6 cases) | tested-passed | test 1; `stage6-7-fixture-test.log` |
| Isolation (only fixture rows added; demo rows and users/bookings/ledger/accounts unchanged; idempotent) | tested-passed | test 2 |
| Hidden before approval (teacher 404, class not listed, demo 1/2 404) | tested-passed | test 3 |
| Real onboarding + admin review → visible, quotable | tested-passed | test 4 |
| Unapproved non-demo teacher: quote and booking refused with the same message as an unknown class; no booking row | tested-passed | test 5 |
| Mutation: HIDE guard removed from the quote path (disposable copy) | tested-failed (mutant caught) | tests 3 and 5 fail on mutant; copy deleted, repo unchanged |
| Repeat run of the CLI on a disposable DB | tested-passed | second run exit 0 |
| Run through a browser (E2E) | blocked | see Workstream C |
| Use in the four Playwright specs | not-run | spec re-pointing awaits owner authorization |

**Test counts:** `stage6-7-nondemo-fixture.test.js` 5/5 exit 0. Full backend `npm test` 293/293 exit 0 (was 288 at Stage 6.6 end; +5 new).

**Honesty note on test 5:** an earlier version of the booking assertion sent a malformed body (`key` instead of `idempotencyKey`) and got a 400 from validation, which would have passed without testing the guard. It was corrected to a well-formed request, which now returns the visibility 404.
