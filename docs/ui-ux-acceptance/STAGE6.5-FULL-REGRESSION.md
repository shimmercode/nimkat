# STAGE 6.5 — FULL REGRESSION

All commands were run from the repository on branch `arena/6dad5e75-nimkat`, HEAD `4901124c3b098c23ab8497e23c3b8f6ba62f0027`. Nothing was committed, pushed, merged, or deployed.

## Backend

| Check | Command (working directory) | Exit | Total | Pass | Fail | Skip |
|---|---|---|---|---|---|---|
| **Full backend suite** | `npm test` (`backend/`) | **0** | **284** | **284** | **0** | **0** |
| Per-file run (32 files, each separately) | `node --test tests/<file>` (`backend/`) | 0 for all 32 | 284 | 284 | 0 | 0 |

Evidence: `evidence-stage6.5/backend-npm-test-full-run.txt`, `backend-per-file-run.txt`, `backend-npm-test-exit.txt`.

### Required backend areas

| Area | Test files | Count (per-file run) | Result |
|---|---|---|---|
| Teacher visibility | `stage6-3-teacher-visibility`, `stage6-4-legacy-hide`, `stage6-2-teacher-legacy` | 6, 6, 6 | Pass |
| Booking and payment restrictions | `stage6-3-booking-visibility`, `stage6-5-friendly-hidden` (new), `services` (17 booking and quote tests within its 64) | 2, 2, 64 | Pass |
| Migration safety | `stage6-3-migration-safety`, `stage6-2-legacy-migration`, `product-recovery` | 9, 3, 3 | Pass |
| Role authorization | `stage6-4-role-authorization` | 7 | Pass |
| Admin authorization | `stage5-security`, `stage5-approval`, `stage6-4-role-authorization` (admin controls) | 9, 5, 7 | Pass |
| Parent authorization and isolation | `stage6-parent`, `stage6-parent-contract` | 7, 8 | Pass |
| Bootstrap security | `stage6-bootstrap` (12), `stage6-2-bootstrap-tty` (4), `stage6-restart` (1) | 12, 4, 1 | Pass |
| Production environment enforcement | `stage6-4-production-env` | 9 | Pass |
| Seed policy | `stage6-seed-policy` | 4 | Pass |
| NGL route authorization | `stage6-2-ngl-authorization` | 22 | Pass |
| NGL ownership and history | `stage6-3-ngl-ownership` (2), `gameleague` (14) | 2, 14 | Pass |
| Financial reconciliation | `gameleague-reconciliation` (5), `club` (17) | 5, 17 | Pass |
| No-cash-reward restrictions | `gameleague` (reward and wallet tests), `gameleague-reconciliation` | 14, 5 | Pass |
| Teacher policy | `stage6-teacher-policy` | 7 | Pass |

Note on "financial reconciliation" and "no-cash-reward": these are covered by the test files named above, which assert ledger and reward outcomes through the API. There is no separate file with those names.

## Frontend

| Check | Command (working directory) | Exit | Result |
|---|---|---|---|
| **Full Vitest suite** | `npx vitest run` (`frontend/`) | **0** | **35 tests, 35 pass, 0 fail, 0 skip, 8 files** |
| TypeScript typecheck | `npx tsc --noEmit` (`frontend/`) | **0** | No errors |
| Production build | `npm run build` (`frontend/`) | **0** | "Compiled successfully"; `/league*`, `/admin/games` routes present |

Vitest files and counts: `api-session` 5, `ngl-nav-visibility` 8, `product-recovery` 6, `page-content` 8, `persian-calendar` 1, `login-input` 2, `editor-markup` 2, `homepage-static-preservation` 3.

Evidence: `evidence-stage6.5/frontend-vitest-output.txt`, `frontend-tsc-output.txt`, `frontend-build-output.txt`.

### Frontend areas

| Area | Result | Basis |
|---|---|---|
| Role-based navigation | Pass (static render, **not browser**) | `ngl-nav-visibility` 8/8 |
| Homepage preservation | Pass (source read, **not browser**) | `homepage-static-preservation` 3/3 |
| NGL frontend | Pass (static render, **not browser**) | `ngl-nav-visibility` 8/8 |
| RTL (React Testing Library) tests | **Not available** — `@testing-library` is not installed in this repository | `node_modules/@testing-library` absent |
| Responsive tests | **Not run** — the only responsive test is the Playwright spec `support-responsive.spec.ts`, which requires a browser | Section 4 of browser report |

## Playwright (browser)

| Check | Result |
|---|---|
| `npx playwright test --list` | Exit 0; **51 tests in 11 files** listed; **0 executed** |
| `npx playwright test` (run) | **Not run — BLOCKED — USABLE BROWSER RUNTIME UNAVAILABLE** |

## Summary of counts

| Suite | Total | Pass | Fail | Skip | Exit |
|---|---|---|---|---|---|
| Backend (`npm test`) | 284 | 284 | 0 | 0 | 0 |
| Frontend (`vitest`) | 35 | 35 | 0 | 0 | 0 |
| Frontend typecheck | — | — | — | — | 0 |
| Frontend build | — | — | — | — | 0 |
| Playwright (browser) | 51 listed | **0 run** | — | — | BLOCKED |

## Limitations

- No browser end-to-end execution occurred.
- Vitest and the backend suite prove API and render-level behaviour in Node. They do not prove browser behaviour.
- The backend suite uses disposable databases only.
- Dependency audit was not run.
- The four Playwright specs that depend on hidden profiles would fail under HIDE on a fresh database (see browser report). This is a known risk, not a result.
