# STAGE 6.4 — REGRESSION AND SECURITY

All commands were run from the repository on the working branch `arena/6dad5e75-nimkat`, HEAD `4901124c3b098c23ab8497e23c3b8f6ba62f0027`. Nothing was committed, pushed, merged or deployed.

## Commands and results

| Check | Command (working directory) | Result |
|---|---|---|
| Backend full suite | `npm test` (`backend/`) | **282 tests, 282 pass, 0 fail, 0 skipped, exit 0** |
| Backend Stage 6.4 files | `node --test` on each file (`backend/`) | legacy-hide 6/6; role-authorization 7/7; production-env 9/9; bootstrap 12/12; seed-policy 4/4 |
| Frontend unit tests | `npx vitest run` (`frontend/`) | **35 tests, 35 pass, 8 files, exit 0** |
| Frontend typecheck | `npx tsc --noEmit` (`frontend/`) | exit 0 |
| Frontend production build | `npm run build` (`frontend/`) | exit 0; compiled successfully; `/league*` and `/admin/games` routes present |
| Browser E2E | none | **BLOCKED — USABLE BROWSER RUNTIME UNAVAILABLE** |

Counts changed from Stage 6.3 (backend 258 → 282; frontend 32 → 35). The 22 new Stage 6.4 backend tests account for most of the increase. Two further tests were not attributed in this stage, and this report does not claim an attribution for them.

## Mutation controls

- HIDE: 10 of 10 CAUGHT (`/tmp/s64/mut64-results.txt`).
- Role and runtime mode: 5 of 5 CAUGHT (`/tmp/s64/mut64b-results.txt`).

Each mutation was applied to a disposable copy of `backend/`, never to the repository.

## Security-relevant changes in this stage

- Fail-closed role check for unsupported roles, including on `/api/auth/me`.
- HIDE rule fails closed on unexpected database errors (rethrows; does not fall back to showing the teacher).
- Startup refuses to run without an explicit supported `NODE_ENV`, before any database is opened.
- Fixture gate unchanged. Production allow-list remains `development` and `test` only.
- Production placeholder mobiles are blocked. No development OTP is returned in production.
- No HTTP bootstrap route exists for the administrator. The bootstrap is an operator CLI.

## Live HTTP checks

Disposable data directories and local ports only, closed after use:

- Unset `NODE_ENV`: refused, no data directory created.
- `NODE_ENV=production`: teacher list empty; `/api/teachers/1` 404; placeholder mobile → `ACCOUNT_BLOCKED`.
- `NODE_ENV=development`: teacher list empty (no approvals).

## Read-only inventory

`backend/scripts/teacher-visibility-inventory.js` ran on a copy of the disposable database. The source database and WAL hashes were unchanged before and after (see `STAGE6.4-PRESERVATION-MANIFEST.md`).

## Lockfiles

`backend/package-lock.json` and `frontend/package-lock.json`, and their copies under `releases/nimkat-final-release/`, match the pre-stage hashes. No dependency was added or changed.

## Known limits

- No browser E2E. Browser-level security (cookies, CSRF in a real browser, rendering) was not tested in this stage.
- No production environment, VPS, Render service or production database was inspected.
- Dependency audit was not run in this stage.
