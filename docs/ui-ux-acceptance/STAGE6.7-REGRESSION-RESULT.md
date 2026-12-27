# Stage 6.7 Final Closure — Regression Result

All results below were produced in this stage. Logs: `evidence-stage6.7-final-closure/regression/`.

| # | Check | Command | Result | Exit |
|---|---|---|---|---|
| 1 | Backend full suite | `npm test` (backend) | 294 pass, 0 fail | 0 |
| 2 | Fixture tests | `node --test tests/stage6-7-nondemo-fixture.test.js` | 6 pass, 0 fail | 0 |
| 3 | TypeScript, app | `tsc -p /tmp/s67-tsconfig.json` | clean | 0 |
| 4 | TypeScript, specs | `tsc -p /tmp/s67-tsconfig-specs.json` | clean | 0 |
| 5 | Vitest | `npx vitest run` | 45 pass in 9 files (was 35 in 8; +10 new fallback tests) | 0 |
| 6 | Production build | `npx next build` | success | 0 |
| 7 | Playwright discovery | `npx playwright test --list` | 51 tests in 11 files | 0 |
| 8 | Launch probe | `chromium.launch` | FAILED (no executable) | 1 |
| 9 | Four specs, isolated | `run-spec-isolated.sh` ×4 | 0 pass; 13 fail; 3 not run | 1 each |
| 10 | Full suite | `run-spec-isolated.sh tests/e2e` | 0 pass; 36 fail; 15 not run | 1 |

## Differences from the previous baseline

- Vitest: +1 file and +10 tests, the new `classes-teacher-fallback` suite. Intended.
- Backend (294), fixture (6), discovery (51/11): identical to the previous stage.
- Browser results (rows 8–10): the same launch failure as before, re-executed in this stage. The earlier results were not reused.
- Production build: rebuilt because `ClassesSearch.jsx` changed; the build passes.

## Preservation-related regression facts

- Lockfiles and both `package.json` files: hashes identical to baseline.
- Frozen bundle: `SHA256SUMS` 323 OK; no change.
- Tracked-modified set: identical to baseline (35 files).
