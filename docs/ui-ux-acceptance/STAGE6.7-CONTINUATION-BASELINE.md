# Stage 6.7 Continuation — Baseline

Branch: `arena/6dad5e75-nimkat` · Base/HEAD: `4901124c3b098c23ab8497e23c3b8f6ba62f0027` · Status: active
Scope: finish the migration of the four Playwright specs to generated non-demo fixtures, plus the review items listed in the continuation directive. Stage 7 is not started. No commit, push, merge, release, deploy, or Render/production access.

## State at start of continuation (from prior Stage 6.7 segments)

| Item | Value | Source |
|---|---|---|
| Staged files | 0 | `evidence-stage6.7-final/00-baseline.txt` |
| Stashes | 0 | same |
| Tracked modified files (before this segment) | 35 | same |
| Frozen bundle `releases/nimkat-final-release/` | `SHA256SUMS` 323 OK, 324 files | `preservation-check.txt` |
| Lockfile diff | 0 | same |
| Playwright | 1.64.1 | same |

## Starting conditions for this segment

- Fixture generator (`backend/tests/support/nondemo-fixture.js`) already rewritten to SQLite-generated IDs; `createNonDemoFixture` / `cleanupNonDemoFixture` exist.
- Shared helper `frontend/tests/helpers/nondemo-teacher.ts` exists.
- The four specs were migrated in the previous continuation pass (see `STAGE6.7-PLAYWRIGHT-SPEC-MIGRATION.md`).
- Browser: `chromium_headless_shell-1248` not installed (`browserType.launch` fails). Earlier install attempt failed on a TLS reset from `cdn.playwright.dev` (see `STAGE6.7-BROWSER-EXECUTION-RESULTS.md`).

## Changes made in this segment

1. `frontend/tests/helpers/nondemo-teacher.ts` — `restoreUnpublishedAgreement` and the admin `GET /api/admin/teaching` reads in `ensurePublishedAgreement` now send `admin.headers`. Before this, the restore call ran without the admin session cookie, returned no `agreement`, and threw a `TypeError` at line 75. This was a real defect in the migration and is fixed. Assertions were not weakened.
2. No product code, no backend code, no lockfile, no dependency, no frozen-bundle, and no homepage change.
3. Evidence folders created: `docs/ui-ux-acceptance/evidence-stage6.7-continuation/` (regression and browser-run logs, SHA-256 manifest).

## Preservation at end of segment

See `evidence-stage6.7-continuation/preservation-check.txt` (refreshed in the final report pass) and `STAGE6.7-CONTINUATION-REGRESSION-RESULTS.md`.

## Classification

- Implemented: helper auth fix; spec migration (four files); fixture generator; reports.
- Tested-passed: backend 294/294, fixture 6/6, tsc (app and specs), Vitest 35/35, Playwright discovery 51/11, `next build`.
- Tested-failed: all four migrated specs at browser launch (no browser executable).
- Blocked: browser execution (no approved install); production NODE_ENV evidence.
