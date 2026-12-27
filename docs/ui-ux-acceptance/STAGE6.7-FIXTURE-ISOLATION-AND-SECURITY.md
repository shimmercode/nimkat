# STAGE 6.7 — Fixture Isolation and Security

## Fixture contract (what exists now)
| Requirement | How it is met | Status |
|---|---|---|
| Disposable DB only | `assertDisposableTarget`: `NODE_ENV` explicitly test/development; `NIMKAT_E2E_FIXTURES=1`; absolute `NIMKAT_DATA_DIR`; not the repo `backend/data`; under OS temp dir or marked disposable | implemented · tested-passed |
| Non-demo teacher and class | `createNonDemoFixture` (SQLite-generated IDs; refuses demo IDs) | implemented · tested-passed |
| Teacher account and application | created **only** by the real onboarding submit (no direct insert) | implemented · tested-passed |
| Real admin approval | `POST /api/admin/teaching/applications/:id/review`, version read from list | implemented · tested-passed |
| Visibility only after approval | hidden before (404, not listed, quote/booking 404); visible after (200, quotable) | tested-passed (backend in-process) |
| Occurrences after approval | `zz-operations` creates occurrences via API after approval (unchanged route, approved link required) | implemented · not-run (browser) |
| Dynamic IDs exposed to tests | returned by CLI and `beforeAll`/test bodies | implemented · tested-passed (backend) |
| Repeatable, cleanup | repeatable structure; new IDs per run; cleanup removes only tag-matched **unreferenced** rows, retains referenced rows and reports the references | implemented · tested-passed |
| No runtime auth bypass | no change under `backend/src` or `frontend/src` | inspected-only · verified by `find -newer` (none) |
| No real users or production credentials | fixture never creates users; OTP accounts only in the disposable DB | tested-passed (test 2: users unchanged) |

## Tests (backend, `backend/tests/stage6-7-nondemo-fixture.test.js`) — 6/6 pass
1. **safety** — 6 unsafe targets refused (production env, unflagged, relative, repo data dir and its subdirectory, non-temp unmarked, undefined) and malformed tags refused; refusal creates nothing. *tested-passed*
2. **generation** — generated IDs are not demo and did not exist before; two creations differ; class owned by its teacher; users/bookings/ledger/accounts/approvals unchanged; demo teachers 1–7 intact. *tested-passed*
3. **cleanup** — unreferenced fixture rows removed; a row referenced by a booking is retained with reason `bookings.class_id`; booking rows never deleted; unknown tag is a no-op; demo teachers intact. *tested-passed*
4. **hidden** — before approval the teacher is 404, the class is not listed, quote 404; demo 1 and 2 remain 404. *tested-passed*
5. **approval** — real onboarding and admin review make the teacher visible (200, name matches) and quotable (200). *tested-passed*
6. **bypass** — an unapproved non-demo teacher's quote and booking are refused with the same message as an unknown class; no booking row is written. *tested-passed*

## Helper-level guard (`frontend/tests/helpers/nondemo-teacher.ts`)
Probed with Node type stripping against a temporary DB, in separate processes:
| Case | Result | Status |
|---|---|---|
| `NODE_ENV=production` | REFUSED (helper) | tested-passed |
| `NIMKAT_E2E_FIXTURES` unset | REFUSED (helper) | tested-passed |
| relative `NIMKAT_DATA_DIR` | REFUSED (helper) | tested-passed |
| repo `backend/data` | REFUSED by backend CLI guard (helper relays exit 1) | tested-passed |
| valid temp target: create then cleanup | ACCEPTED, cleanup removed the rows | tested-passed |

## Mutation testing (disposable copies; primary tree not mutated) — `evidence-stage6.7-continuation/mutation-results.txt`
| Mutant | Result | Status |
|---|---|---|
| M1 public teacher endpoint hidden check removed | exit 1; 3 pass / 3 fail | tested-failed (mutant caught) |
| M2 hidden set emptied (`hiddenTeacherIds`) | exit 1; 3 pass / 3 fail | tested-failed (mutant caught) |
| M3 fixture environment flag check disabled | exit 1; 5 pass / 1 fail | tested-failed (mutant caught) |
| M4 repo data-dir refusal removed | exit 1; 5 pass / 1 fail | tested-failed (mutant caught) |
| M5 cleanup dependency check removed | exit 1; 5 pass / 1 fail | tested-failed (mutant caught) |

Spec-level mutation (browser) is **not-run**.

## Lifecycle note (deliberate)
Approved fixtures are **retained**: the approval, application, and any booking are audit or financial records and must not be deleted. The disposable database directory is the lifecycle boundary and is removed as a whole by the operator. Cleanup in code removes only unreferenced rows.

## Live HTTP smoke (not E2E)
Backend started on a temporary DB (`NODE_ENV=test`, `NIMKAT_E2E_FIXTURES=1`), fixture created while the server ran: unapproved teacher 404; demo 1 and 2 404; fixture class not in `/api/classes`; `/api/pages/teacher-profile` 200; unauthenticated quote of hidden class 404; cleanup removed the unreferenced fixture. Server stopped and temp DB removed. *tested-passed (HTTP-level, not browser E2E)*
