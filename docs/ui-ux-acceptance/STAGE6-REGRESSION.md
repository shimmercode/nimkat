# STAGE 6 — Regression and Environment Report

## Baseline (before changes)
- Branch `arena/6dad5e75-nimkat`, HEAD `4901124`, 40 status entries (recorded in `/tmp/stage6/baseline-status.txt`).
- Stage 5 documents hashed (`/tmp/stage6/baseline-docs.sha256`). After Stage 6: **all 8 unchanged**.

## Backend tests
| Command | Result |
|---|---|
| `cd backend && npm test` (= `node --test tests/*.test.js`), final run | **165 / 165 pass**, 0 fail, 0 cancelled |
| Breakdown | 148 at end of Stage 5 + 7 `stage6-bootstrap` + 7 `stage6-parent` + 3 `stage6-teacher-policy` = 165 |
| `tests/stage5-security.test.js` | 9/9 (one assertion corrected for the teacher-approval policy; see STAGE6-LEGACY-ACCOUNTS.md) |
| Intermediate failure found and fixed | 1: Stage 5 promotion test assumed role-only access. Fixed by stating the new policy explicitly. |

No test was deleted, skipped, or weakened. One assertion was made stricter (role-only promotion → 403) and one expectation was updated to the approved policy.

## Frontend
No frontend file was changed in Stage 6. Stage 5 results stand: `tsc` exit 0, `vitest` 24/24, `build` exit 0. Build-only results are not browser acceptance.

## Environment
- `node_modules` in `backend` and `frontend` present (installed with `npm ci`; lockfiles unchanged: verified `git status` shows 0 changes to either lockfile).
- No `backend/data` directory left behind (verified after every test run).
- Temporary DBs created under `os.tmpdir()` by tests and removed by `after` hooks.
- Scripts run through `spawnSync` in tests with `NIMKAT_DATA_DIR` pointing at temp directories.

## Workspace
- `git status`: 46 entries (40 baseline + 6 new: `backend/scripts/audit-accounts.js`, `backend/scripts/bootstrap-admin.js`, `backend/src/modules/auth/default-accounts.js`, three `backend/tests/stage6-*.test.js`).
- Tracked modifications in Stage 6: `backend/src/db.js` (admin seed made non-production only), `backend/src/modules/auth/index.js` (deny-list, middleware check, `/auth/me`, teacher approval in `requireRole`), `backend/tests/stage5-security.test.js` (one assertion).

## Network / infrastructure
No network failures in this stage. All test runs were local.

## Not run
- Browser checks (BLOCKED: no browser runtime).
- Any production database (no access, and not permitted).
- NGL test suite inside the working branch (NGL not integrated).
