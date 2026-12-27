# STAGE 6.3 — Test and regression report

Labels: **automated-test verified** · **runtime verified** · **blocked** · **not run**

## 1. Results (final tree)

| Suite | Command | Total | Pass | Fail | Skip | Blocked | Label |
|---|---|---|---|---|---|---|---|
| Backend, complete | `cd backend && npm test` (= `node --test tests/*.test.js`) | **258** | **258** | 0 | 0 | 0 | automated-test verified |
| Frontend typecheck | `cd frontend && npx tsc --noEmit` | exit 0 | | | | | automated-test verified |
| Frontend unit | `npx vitest run` | **32** (7 files) | **32** | 0 | 0 | 0 | automated-test verified |
| Frontend production build | `npm run build` | exit 0 | | | | | automated-test verified |
| Frontend browser E2E | `npm run test:e2e` | — | — | — | — | **all** | **blocked** (no browser binary; see `STAGE6.3-NGL-FRONTEND-E2E.md`) |

New tests this stage: backend +17 (6 teacher visibility, 2 booking visibility, 7 migration safety, 2 NGL ownership); frontend +8 (NGL nav render). Final totals: 258 backend and 32 frontend. The pre-stage totals were not re-measured in this stage, so no before/after delta is claimed.

## 2. Targeted suites (all pass)

| Suite | File | Tests | Result |
|---|---|---|---|
| NGL authorization matrix | `backend/tests/stage6-2-ngl-authorization.test.js` | 22 | 22 pass |
| NGL games (ten games, anti-cheat, rewards, duels, admin) | `backend/tests/gameleague.test.js` | 14 | 14 pass |
| NGL reconciliation and concurrency | `backend/tests/gameleague-reconciliation.test.js` | 5 | 5 pass |
| NGL ownership (new) | `backend/tests/stage6-3-ngl-ownership.test.js` | 2 | 2 pass |
| Legacy migration (process restarts) | `backend/tests/stage6-2-legacy-migration.test.js` | 3 | 3 pass |
| Migration safety (new) | `backend/tests/stage6-3-migration-safety.test.js` | 7 | 7 pass |
| Teacher visibility (new) | `backend/tests/stage6-3-teacher-visibility.test.js` | 6 | 6 pass |
| Booking visibility (new) | `backend/tests/stage6-3-booking-visibility.test.js` | 2 | 2 pass |
| Teacher legacy matrix | `backend/tests/stage6-2-teacher-legacy.test.js` | 6 | 6 pass |
| Bootstrap, TTY (real pseudo-terminal) | `backend/tests/stage6-2-bootstrap-tty.test.js` | 4 | 4 pass (runtime verified) |
| Bootstrap (CLI, concurrency, closure) | `backend/tests/stage6-bootstrap.test.js` | 12 | 12 pass |
| Restart (full process) | `backend/tests/stage6-restart.test.js` | 1 | 1 pass |
| Seed policy | `backend/tests/stage6-seed-policy.test.js` | 4 | 4 pass |
| Product recovery | `backend/tests/product-recovery.test.js` | 3 | 3 pass |
| Services (includes teacher schedule, reviews) | `backend/tests/services.test.js` | 64 | 64 pass |
| NGL navigation render (new) | `frontend/tests/unit/ngl-nav-visibility.test.ts` | 8 | 8 pass (render-verified, not browser) |

Concurrency: `stage6-bootstrap` "concurrent consume attempts with one token - exactly one succeeds"; `gameleague-reconciliation` tests 3–5.

## 3. Mutation checks (controls removed in disposable copies)

A control is only proven if removing it makes a test fail. Results from this stage:

| Control removed | Test that must fail | Result |
|---|---|---|
| Schedule hidden check (`scheduling/index.js`) | `stage6-3-teacher-visibility` | 1 fail (pre-fix file tested) |
| Class-detail hidden check (`server.js`) | `stage6-3-teacher-visibility` | 1 fail |
| Quote/booking hidden check (`payments/index.js`) | `stage6-3-booking-visibility` | 1 fail (at quote) |
| Broad catch restored in `hiddenTeacherIds` | `stage6-3-migration-safety` | 1 fail |
| Session owner bypass (`sessionView(1, …)`) | `stage6-3-ngl-ownership` | 1 fail |
| History not scoped (`history(1, …)`) | `stage6-3-ngl-ownership` | 1 fail (after the test was strengthened; see §4) |
| `adminOnly` filter removed (`PanelLayout.jsx`) | `ngl-nav-visibility` | 1 fail |
| `studentOnly` filter removed (`PanelLayout.jsx`) | `ngl-nav-visibility` | 3 fail |
| No-op control (unchanged code) | — | passes, as expected |

From Stage 6.2 (not re-run in this stage, recorded in `STAGE6.2-*`): player routes opened to all roles (15 fail); wallet validator open (fail); real-money constant true (fail); MEHR05 control ignored by quote (fail); public listing shows demo teachers (fail); unapproved profiles listed (fail).

## 4. Test quality review (modified tests)

| Test | Changed when | Why the old expectation became invalid | New assertion reflects | Business logic still covered | Notes |
|---|---|---|---|---|---|
| `gameleague.test.js` test 9 (6.2) | 6.2 | Cash policy: `walletToman` forced to 0 | Season reward has no cash | Season leaderboard and claim still covered | |
| `gameleague-reconciliation.test.js` (6.2) | 6.2 | Same cash policy | Cash suppressed, audited; config refuses non-zero | Coins, idempotency, concurrency, ledger | |
| `stage6-2-ngl-authorization.test.js` (6.2) | **6.3 (rename)** | The `editor` category used a non-existent role | Renamed to `unknown-role` | All 20 routes and all roles (22 tests, verified by a direct run) | Honest category now |
| `stage6-2-legacy-migration.test.js` (6.2) | **6.3** | Quote and booking used demo class 1, which is now hidden. Tests would fail for a reason unrelated to coupons | Quote and booking use visible class 50 (added by the fixture) | MEHR05 refusal, LEGIT10 acceptance, restart and repeat: assertions unchanged | Class count 5 → 6 (fixture adds one class); "classes of demo teachers not public" now asserts the public list is exactly `[50]` (stronger than "0") |

Stage 6.3 tests were checked against the pre-fix code (§3) to confirm they fail when the control is missing.

Weak tests found and fixed in this stage:
- The NGL history test passed even with unscoped history, because an unfinished session never appears in history. Rewritten to insert a real `game_results` row owned by student 1. The mutation now fails.
- The migration broad-catch mutation first targeted the wrong `catch`. Corrected to the `teacher_accounts` catch, and it now fails.
- An early probe showed a booking idempotency key must be 16–100 characters. The first version of the booking test used 15, so it failed for an input reason. Corrected.

Not weakened: no assertion was removed to obtain a pass. Changed assertions are listed above with reasons.

## 5. Lockfiles, docs and regression

- Lockfiles (`backend/package-lock.json`, `frontend/package-lock.json`, and copies under the tracked `releases/` tree): SHA-256 unchanged from baseline (`/tmp/s62/lock-now.sha256`). Git shows no change.
- Stage 5, 6, 6.1 and 6.2 report files: 63 of 63 SHA-256 unchanged (`/tmp/s63/docs-before.sha256`).
- No file deleted or renamed (status comparison, see `STAGE6.3-PRESERVATION-MANIFEST.md`).

## 6. Known gaps

- Browser E2E: **blocked**. No UI interaction is verified.
- No NGL browser spec exists in the repository.
- Unlinked teacher policy: owner decision.
- Application log files: not inspected.
- Real production data: not accessed. Migration verified only on a disposable copy.
- TTY bootstrap verified in a sandbox pseudo-terminal, not on the owner's host.
