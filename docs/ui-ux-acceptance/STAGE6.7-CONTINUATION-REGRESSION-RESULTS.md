# Stage 6.7 Continuation — Regression Results

All commands ran in this continuation segment. Logs are in `evidence-stage6.7-continuation/regression/`. Hashes are in `sha256-continuation-final-evidence.txt`.

| # | Check | Command (working dir) | Result | Exit | Log |
|---|---|---|---|---|---|
| 1 | Backend full suite | `npm test` (backend) | 294 pass, 0 fail | 0 | `backend-npm-test.log` |
| 2 | Fixture tests | `node --test tests/stage6-7-nondemo-fixture.test.js` (backend) | 6 pass, 0 fail | 0 | `fixture-tests.log` |
| 3 | TypeScript, app | `tsc -p /tmp/s67-tsconfig.json` (frontend) | no errors | 0 | `tsc-app.log` |
| 4 | TypeScript, specs | `tsc -p /tmp/s67-tsconfig-specs.json` (frontend) | no errors | 0 | `tsc-specs.log` |
| 5 | Vitest | `npx vitest run` (frontend) | 35 pass in 8 files | 0 | `vitest.log` |
| 6 | Playwright discovery | `npx playwright test --list` | 51 tests in 11 files | 0 | `playwright-list.txt` |
| 7 | Production build | `npx next build` (frontend) | build succeeded | 0 | `frontend-build.log` |
| 8 | Fixture mutants M1–M5 | (earlier this continuation) | 5/5 caught | 1 per mutant (expected) | `mutation-results.txt` |
| 9 | Browser specs, isolated | `run-spec-isolated.sh` | 0 passed; 13 failed; 3 not run | 1 each | `browser-runs/` |
| 10 | Full 51-test browser suite | — | not run | — | — |

## Interpretation

- Checks 1–7 are non-browser tests (unit, API, type, discovery, build). They do not count as browser E2E.
- Check 8 is an intentional break-test; exit 1 means the mutant was caught.
- Checks 9–10 are blocked by the missing Chromium executable.

## Preservation

- Frozen bundle: not modified; `SHA256SUMS` 323 OK (see `STAGE6.7-CONTINUATION-FINAL-REPORT.md`).
- Source under `backend/src` and `frontend/src`: unchanged in this segment.
- Lockfiles: unchanged.
- Homepage / static teacher content: unchanged.
- Historical STAGE6.3–6.6 reports: not rewritten.
