# Stage 6.1 — Regression

## Commands and results

| Check | Command or source | Result |
|---|---|---|
| Full backend suite | `cd backend && npm test` (log `/tmp/s61/full-2.txt`) | 204 tests, 204 pass, 0 fail, 0 cancelled, exit 0, about 14 s |
| Bootstrap | `tests/stage6-bootstrap.test.js` | 12/12 pass (includes route absence, argv refusal, concurrency, reissue, SMS-before-issuance) |
| Persistent-DB restart | `tests/stage6-restart.test.js` (real `node src/server.js` processes) | 1/1 pass |
| Seed policy | `tests/stage6-seed-policy.test.js` | pass (in full suite) |
| Legacy accounts | `scripts/audit-accounts.js` on disposable copies | exit 0 on both copies |
| Teacher approval | `tests/stage6-teacher-policy.test.js` | 7/7 pass |
| Parent security | `tests/stage6-parent-contract.test.js` (8/8), `tests/stage6-parent.test.js` (7/7) | pass |
| NGL | `tests/gameleague.test.js` (14/14), `tests/gameleague-reconciliation.test.js` (4/4) | pass |
| Stage 5 security | `tests/stage5-security.test.js` (one assertion changed in stage 6.1) | pass |
| Product recovery | `tests/product-recovery.test.js` (`NODE_ENV=test` declared) | pass |
| Fresh production DB | rebuilt from final code with `NODE_ENV=production` and throwaway secrets | boot exit 0; audit zero residue |
| Mutation checks (in copies) | withdrawal gate removed: 1 fail; revoke gate removed: 1 fail; `FIXTURES_ENABLED = true`: 2 fail; bootstrap argv refusal disabled: caught after stderr assertion added; parent files-scope check removed: 1 fail | every mutation caught |
| TypeScript, frontend tests, production build | not run | frontend unchanged in this stage |

## Preservation

- Lockfiles: `backend/package-lock.json` and `frontend/package-lock.json` match the hashes in `/tmp/s61/lock.sha256`. Unchanged.
- Stage 5 and Stage 6 reports: all 30 baseline documents (STAGE5 and STAGE6 reports) match the SHA-256 list (`/tmp/s61/docs-baseline.sha256`). Unchanged. The Stage 6.1 deliverables (`STAGE6.1-*.md`) are new and are not in the baseline.
- The `docs/ui-ux-acceptance/` directory is **untracked by Git** on this branch (`git ls-files` returns 0 files there). Its contents are therefore protected only by the hash baseline, not by Git history. This is a limitation to note for review.
- No reset, clean, stash, destructive migration, or data deletion was performed. A stray `backend/data` created by an ad-hoc command in this stage was moved (not deleted) to `/tmp/s61/stray-backend-data`.
- Nothing was committed, pushed, merged, released, deployed, or changed on Render.

## Changed-file list (backend and docs, from `git status --untracked-files=all`)

Modified tracked files:
- `backend/src/db.js`
- `backend/src/modules/auth/index.js`
- `backend/src/modules/commerce/earnings.js` (Stage 6.1: withdrawal teacher gate)
- `backend/src/modules/education/materials.js` (Stage 6.1: revoke teacher gate; Main CSP header on downloads unchanged)
- `backend/src/modules/panel/index.js` (pre-Stage 6, preserved)
- `backend/src/modules/scheduling/index.js` (pre-Stage 6, preserved)
- `backend/src/modules/scheduling/onboarding.js` (pre-Stage 6, preserved)
- `backend/src/server.js` (pre-Stage 6 changes plus one NGL line)
- `backend/tests/product-recovery.test.js` (`NODE_ENV=test`)

New files from this stage:
- `backend/scripts/audit-accounts.js`
- `backend/scripts/bootstrap-admin.js`
- `backend/src/modules/auth/default-accounts.js`
- `backend/src/modules/gameleague/engine.js`, `games.js`, `index.js` (NGL)
- `backend/tests/gameleague.test.js` (NGL), `gameleague-reconciliation.test.js`
- `backend/tests/stage6-bootstrap.test.js`, `stage6-parent-contract.test.js`, `stage6-restart.test.js`, `stage6-seed-policy.test.js`, `stage6-teacher-policy.test.js`
- `docs/ui-ux-acceptance/STAGE6.1-*.md` (eight reports, see FINAL-VERDICT)

Files that also appear untracked from earlier stages and were not created in this stage: `backend/tests/stage4-contracts.test.js`, `stage5-approval.test.js`, `stage5-course-requests.test.js`, `stage5-security.test.js`, `stage6-parent.test.js`; `docs/master-review/`; `docs/ui-ux-acceptance/` Stage 4–6 reports and assets.

## Frontend

Frontend files changed in this stage: none. The frontend working tree differences that predate this stage (`app/layout.tsx`, `PanelLayout.jsx`, `Login.jsx`, `StudentHome.jsx`, `TeacherHome.jsx`, and untracked admin, editor, and support routes) are preserved as they were.
