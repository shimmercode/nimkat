# STAGE 6.5 — FINAL ACCEPTANCE

## Verdict: PARTIAL

Reason: Browser E2E acceptance is **BLOCKED — USABLE BROWSER RUNTIME UNAVAILABLE**. The Stage 6.5 criteria for COMPLETE require a genuinely completed browser E2E run, and none was possible. Everything else in the stage passed, with two low-to-medium findings, one of which needs an owner decision.

Separately, **actual live production `NODE_ENV` configuration is NOT VERIFIED — LIVE PRODUCTION NODE_ENV CONFIGURATION NOT PROVIDED.** This is labelled as unverified and is not presented as live deployment acceptance.

No production change, deployment, commit, push, merge, release, tag, Render change, VPS change, or production database access occurred.

## Criteria check

| Criterion for COMPLETE | Result |
|---|---|
| 24-test reconciliation resolved with evidence | **Met.** 6.3→6.4 +24 fully attributed; 6.4→6.5 +2 (new). See `STAGE6.5-BACKEND-TEST-RECONCILIATION.md`. |
| Full backend and frontend regression passes | **Met.** Backend 284/284, exit 0. Frontend Vitest 35/35, typecheck and build exit 0. |
| Required browser E2E genuinely completed successfully | **Not met — BLOCKED.** No browser runtime. 0 browser tests executed. |
| Production source enforcement verified | **Met.** |
| No unresolved critical or high-severity issue | **Met.** No critical or high issue found. Two open findings: F-1 (low), F-2 (medium). |
| Preservation checks pass | **Met.** No tracked file changed in Stage 6.5. Manifest in `STAGE6.5-PRESERVATION-MANIFEST.md`. |

Because the browser criterion is not met, the verdict cannot be COMPLETE. Because implementation and automated regression are successful and the browser requirement is unverified, the verdict is PARTIAL, as the criteria define.

## Stage 6.5 headline results

- **24-test difference:** 6.3 → 6.4 was +24 = Legacy HIDE 6 + Role authorization 7 + Production environment 9 + two `hiddenTeacherIds` missing-table tests added to `stage6-3-migration-safety.test.js` (the previously unattributed two). Two renames contribute 0. Stage 6.5 added a two-test regression for the friendly-group booking route, so the total is **284**.
- **Backend:** `npm test`, exit 0, 284 total, 284 pass, 0 fail, 0 skipped.
- **Frontend:** `npx vitest run` 35/35 (8 files); `npx tsc --noEmit` exit 0; `npm run build` exit 0.
- **Browser:** BLOCKED. 51 Playwright tests exist and were listed, not run.
- **Production source enforcement:** verified.
- **Disposable runtime:** unset, empty, `Production`, and `prod` refuse startup with no database created. `production` boots with no demo accounts, blocks the placeholder OTP, returns no `devCode`, and keeps a stable fingerprint across three boots. `development` and `test` start and seed fixtures as designed.
- **Live `NODE_ENV`:** NOT VERIFIED.
- **Owner decisions:** HIDE, PRESERVE, NOT SUPPORTED, and REQUIRED/enforced are intact by test and by static inspection.

## Evidence classification

Each item below is classified by the strongest evidence that exists. Nothing is placed in a higher class than its evidence supports.

| Item | Implemented | Automated-tested | Runtime-tested | Browser-tested | Static-inspected | Not tested | Blocked | Not verified |
|---|---|---|---|---|---|---|---|---|
| Legacy teacher HIDE (approved-only rule, all public routes) | Yes (6.4) | Yes (API, 6+6+2 tests) | Yes (dev and production boot) | **No** | Yes (route sweep) | Browser visibility | Browser | — |
| Friendly-group hidden booking (second entry point) | Yes (6.4 guards) | Yes (new 6.5 test; mutation-checked) | Yes (probe) | No | Yes | — | — | — |
| Friendly route status code 422 vs 404 | No change (F-1) | — | Yes (probe) | No | Yes | — | — | — |
| Homepage static content preserved | Yes (no change) | Yes (3 source-read tests) | — | **No** | Yes (`git diff`, blob hashes) | Rendered homepage | Browser | — |
| Unsupported role fail-closed (403) | Yes (6.4) | Yes (7 tests, mutation-checked) | Yes (API) | **No** | Yes | Browser navigation | Browser | — |
| No `editor` user role | Yes (no role value) | — | — | — | Yes (`git grep`) | — | — | — |
| `/editor/*` page-builder admin-only | Yes (existing) | Yes (control test) | Yes (API) | No | Yes | — | Browser | — |
| `NODE_ENV` required, source enforcement | Yes (6.4) | Yes (9 + 4 + 12 tests, mutation-checked) | Yes (matrix) | — | Yes | — | — | — |
| Live production `NODE_ENV` | Documented | — | — | — | Yes (no owner evidence) | — | — | **NOT VERIFIED — LIVE PRODUCTION NODE_ENV CONFIGURATION NOT PROVIDED** |
| Release bundle contains the gate | **No** (F-2) | — | — | — | Yes | — | — | Owner decision |
| NGL ten games (player-only, ownership, validation, history, duplicates, rewards, no payout, navigation) | Yes (6.1–6.3) | Yes (API: 14 + 22 + 2 + 5) | — | **No** | Yes | Browser navigation and error states | **Browser** | — |
| NGL admin-only game management | Yes | Yes (API 403) | — | **No** | Yes | Browser | Browser | — |
| Parent isolation | Yes | Yes (API: 7 + 8) | — | **No** | Yes | — | Browser | — |
| Backend full regression | — | **Yes** (284/284) | Yes (Node) | — | — | — | — | — |
| Frontend regression (Vitest, typecheck, build) | — | **Yes** (35/35; exit 0; exit 0) | Build yes | — | — | RTL, responsive | Browser | — |
| Playwright suite | — | — | — | **No (0 of 51 run)** | Listed | All 51 | **Browser** | — |

Notes:
- "Automated-tested" for NGL and parent items is API-level testing in Node, not browser testing.
- Vitest's NGL navigation and homepage checks read static markup or source files. They are not browser tests.

## Findings

| ID | Severity | Finding | Status |
|---|---|---|---|
| F-1 | Low | The friendly-group route rejects a hidden teacher's class with 422 "teacher account not yet approved" (quote and booking return 404). No record is written. The message reveals the teacher's approval state to an authenticated student. | **Not changed.** Owner decision. |
| F-2 | Medium | `releases/nimkat-final-release/` (frozen v1.10.0 copy) does not contain the Stage 6.4 startup gate. Its Docker files set `NODE_ENV=production`, so it does not fall into development. The gate is still absent from that copy, and the copy is 15 differing entries from the working-tree `backend/src`. | **Not changed** (release copy is a historical deliverable; changing it is a release action). Owner decision: rebuild the bundle or keep the working tree as the only deployable source. |
| F-3 | Blocker for browser acceptance | Four Playwright specs (`page-editor`, `remaining-flows`, `zz-next-modules`, `zz-operations`) depend on public profiles `/teachers/1` and `/teachers/2`, which HIDE hides on a fresh database. They will fail on policy grounds in a browser run. | **Not changed** (assertions must not be altered to pass). Fixture or owner decision required before the browser run. |
| F-4 | Blocker (verification) | Live production `NODE_ENV` is not verifiable from the repository. | **NOT VERIFIED — LIVE PRODUCTION NODE_ENV CONFIGURATION NOT PROVIDED.** Owner to confirm the service environment. |
| F-5 | Observation | The friendly route has two protecting layers (`validate` approval check, and `quote()` hidden guard). Removing either alone is survived by the other. Removing both is caught. | Covered by the new test. Not a defect. |
| F-6 | Documentation | Stage 6.4 reports did not record that two tests were added to `stage6-3-migration-safety.test.js`. Stage 6.5 reconciles this. The 6.4 reports are not rewritten. | Resolved by reconciliation. |

No critical or high severity issue was found.

## Product changes in Stage 6.5

**None.** The one code file added is `backend/tests/stage6-5-friendly-hidden.test.js` (regression test, 2 tests). No product behaviour, route, guard, or configuration changed. The friendly reproduction was run against disposable data and produced no lasting change.

## Mutation controls

| Set | Result | Evidence |
|---|---|---|
| M1–M10 (HIDE guards, Stage 6.4) | 10 of 10 caught | `evidence-stage6.5/mutation-M1-M10-results.txt` (copy of Stage 6.4 result) |
| M11–M15 (role and runtime mode, Stage 6.4) | 5 of 5 caught | `evidence-stage6.5/mutation-M11-M15-results.txt` (copy of Stage 6.4 result) |
| M16 (friendly approval check removed) | Survived (layered defence) | `mutation-M16-…txt` |
| M17 (friendly `quote()` hidden guard removed) | Survived (layered defence) | `mutation-M17-…txt` |
| M18 (both removed) | **Caught** (friendly test fails) | `mutation-M18-…txt` |

Mutations were applied to disposable copies only. The restored copy was byte-compared with the repository before the full run.

## Not done (by rule)

- No browser download or browser installation.
- No commit, push, merge, tag, release, deployment.
- No production database, Render, or VPS access.
- No lockfile change.
- No Stage 7 work.
- No historical report (Stage 5 to 6.4) rewritten.

## Reports in this stage

`STAGE6.5-FINAL-ACCEPTANCE.md` (this file), `STAGE6.5-BACKEND-TEST-RECONCILIATION.md`, `STAGE6.5-BROWSER-E2E-ACCEPTANCE.md`, `STAGE6.5-PRODUCTION-ENVIRONMENT-VERIFICATION.md`, `STAGE6.5-OWNER-DECISION-REGRESSION.md`, `STAGE6.5-FULL-REGRESSION.md`, `STAGE6.5-PRESERVATION-MANIFEST.md`. Evidence: `evidence-stage6.5/`.
