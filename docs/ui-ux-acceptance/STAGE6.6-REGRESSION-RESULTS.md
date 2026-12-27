# Stage 6.6 — Regression Results

All runs are local, on disposable databases, in this sandbox. None is deployment proof.

| Check | Result | Evidence |
|---|---|---|
| Backend full suite (`npm test`) | **287/287 pass**, exit 0 (Stage 6.5: 284) | `evidence-stage6.6/backend-npm-test-full.txt`, `backend-npm-test-exit.txt` |
| Stage 6.6 friendly test (new) | 3/3 pass | `evidence-stage6.6/friendly-404-test-output.txt` |
| Friendly test on pre-change code | 2 fail (422 vs 404), 1 pass | `evidence-stage6.6/friendly-mutation-result.txt` |
| Frontend `tsc --noEmit` | exit 0 | `evidence-stage6.6/frontend-tsc-output.txt` |
| Frontend `vitest run` | **35/35 across 8 files**, exit 0 | `evidence-stage6.6/frontend-vitest-output.txt` |
| Frontend `npm run build` | exit 0 | `evidence-stage6.6/frontend-build-output.txt` |
| Playwright inventory (`--list` only) | 51 tests in 11 files; **none executed** | `evidence-stage6.6/playwright-list-output.txt` |
| Stage 6.5 post-state hash list | all entries OK (0 mismatches) | `evidence-stage6.6/sha256-stage6.5-list-recheck.txt` |
| Stage 6.6 changed-file hashes | recorded | `evidence-stage6.6/sha256-stage6.6-changed.txt` |

## Not run

- Browser E2E (no runtime; see the browser report).
- Live production verification (see the production report).

## Notes

- The backend count went from 284 to 287 because of the three new Stage 6.6 tests. No test was removed or weakened. The Stage 6.5 friendly test was not edited; it asserts a 4xx range and still passes.
- Earlier per-file runs in Stage 6.5 were not repeated in this stage; the full suite is the regression basis here.
