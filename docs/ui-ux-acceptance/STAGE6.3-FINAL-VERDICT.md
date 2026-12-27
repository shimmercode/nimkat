# STAGE 6.3 — Final verdict

## Verdict: PARTIAL

Stage 6.2 is **not closed as COMPLETE**. The backend and migration work is verified. Three gates remain open: browser verification of the NGL frontend is **blocked**, the unlinked-teacher visibility policy is an **owner decision**, and the homepage's fabricated teacher content is an **owner decision**.

No production deployment, Render change, production database access, real payment, real SMS, commit, push, merge, release, tag, or Stage 7 work took place.

## Acceptance gates

| Gate | Status | Evidence |
|---|---|---|
| Legacy migration verified on disposable databases | **Met** | `STAGE6.3-MIGRATION-SAFETY.md`: 9 criteria; production-mode boot on a full copy, counts identical across two boots |
| MEHR05 disabled; legitimate coupon intact | **Met** | runtime (quote → 400) and `stage6-3-migration-safety` tests 4–5; `stage6-2-legacy-migration` tests 1–2 |
| Teacher visibility policy explicitly resolved and consistently enforced | **Not met** | Consistently enforced for pending, rejected, demo: yes (9 surfaces, tests). **Unlinked-profile policy: owner decision.** Homepage fabricated teachers: **owner decision** |
| All 20 NGL routes pass the role matrix | **Met** | `stage6-2-ngl-authorization`: 22/22 (route list derived from the router; roles incl. unknown and anonymous) |
| All ten games intact | **Met (backend)** | `gameleague` tests 1, 6, 7, 10, 14; `games.js` and `index.js` byte-identical to the Stage 5 reference; `engine.js` diff vs reference limited to the cash-policy and middleware lines |
| Real-money rewards impossible under the approved configuration | **Met** | `gameleague-reconciliation` tests 1–2; constant gate `REAL_MONEY_REWARDS_ENABLED=false`; `wallet_rial` literal 0; mutation → fail |
| NGL frontend passes required browser checks | **Not met — BLOCKED** | No browser binary can be installed in this sandbox (Chromium download blocked). See `STAGE6.3-NGL-FRONTEND-E2E.md` |
| Full regression suites pass | **Met** | Backend 258/258; frontend vitest 32/32; tsc exit 0; build exit 0 |
| Existing user changes and prior deliverables preserved | **Met** | `STAGE6.3-PRESERVATION-MANIFEST.md`: no removed entries; 63/63 report hashes; lockfiles unchanged |
| No prohibited deployment or Git action | **Met** | No commit, push, merge, release, tag, deploy, Render or production action |

## What was actually implemented in this stage

1. Teacher discovery leaks closed: class schedule (S1) and quote/booking by class id (S2) now return 404 for hidden teachers.
2. Frontend fabricated-teacher fallbacks removed from class search, class detail and teacher profile (S4, S5).
3. `hiddenTeacherIds` no longer hides database errors; it tolerates only missing tables (S3).
4. NGL `/admin/games` navigation item restricted to admins (S6).
5. Read-only inventory tool for the unlinked-profile decision (`backend/scripts/teacher-visibility-inventory.js`).
6. New tests: teacher visibility (6), booking visibility (2), migration safety (7), NGL ownership (2), frontend navigation render (8).
7. Authorization matrix's "editor" category renamed to "unknown-role", so no non-existent role is claimed.
8. Production-mode runtime verification of migration idempotence and placeholder refusal, on a disposable copy.

## Test counts

- Backend: **258 total, 258 pass, 0 fail, 0 skipped, 0 blocked** (`cd backend && npm test`).
- Frontend unit: **32 total, 32 pass** (`npx vitest run`, 7 files). Typecheck exit 0. Production build exit 0.
- Browser E2E: **0 run, blocked**.

## Verified by browser

**Nothing.** No browser test ran. Route and nav checks are HTTP-level or static-markup-level and are labelled as such.

## Blocked

- Browser E2E for the NGL frontend (no Chromium available; download host not permitted). Exact error: `npx playwright install chromium` → `Download failure`.
- Application log files: not inspected.
- Production migration: not run (no production access). Verified on a disposable copy only.
- Bootstrap TTY on the owner's host: verified in a sandbox pseudo-terminal only.

## Owner decisions required

1. **Unlinked legacy teacher profiles:** hide until verified (proposed; a read-time change in `hiddenTeacherIds`, no data writes) or keep visible. Run `backend/scripts/teacher-visibility-inventory.js` on a backup copy of production first to size the impact.
2. **Homepage static teacher content** (`views/Home.jsx`, `blocks/home-blocks-1.jsx`): remove, or replace with live API data. Currently it shows demo teachers with fabricated ratings, and two links point to hidden profiles (404).
3. **Editor role:** does one exist or should one? None exists. The matrix does not claim one.
4. **Placeholder accounts:** refused only in production mode. Confirm the deployment sets `NODE_ENV=production`.
5. **Admin navigation for non-admins:** other admin menu items (Main-owned) are shown on `/admin` paths. Decide whether to filter them by role.
6. **Playwright browser:** approve a browser install path, or run `npm run test:e2e` on a machine with a browser. Then write an NGL league spec (none exists).
7. **Test changes to review:** `stage6-2-legacy-migration.test.js` (demo class replaced by visible class 50; class count 6); `stage6-2-ngl-authorization.test.js` (category renamed).

## Corrections to earlier reports

- Stage 6.2 said demo teachers were hidden from all public surfaces. Not true before this stage (schedule, booking and frontend fallbacks leaked; homepage still does). Fixed except the homepage.
- Stage 6.2 authorization matrix had an "editor" category for a non-existent role. Renamed.
- Application log files were not inspected in this stage, so no claim about them is made.

## Stop

Stage 6.3 stops here for owner review. Stage 7 has not started. Nothing has been committed, pushed, merged, released, deployed, or changed on Render or in production.
