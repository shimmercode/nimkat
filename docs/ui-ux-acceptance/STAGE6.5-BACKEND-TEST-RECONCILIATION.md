# STAGE 6.5 — BACKEND TEST RECONCILIATION (the 24-test difference)

Scope: explain the change in the backend test count from Stage 6.3 (258) to Stage 6.4 (282), then the Stage 6.5 change to the final count.

## Summary

| Point | Value | Status |
|---|---|---|
| Stage 6.3 backend total | 258 | Historical (Stage 6.3 run output, `/tmp/s63/full3.txt`, copied as name list in evidence) |
| Stage 6.4 backend total | 282 | Historical (Stage 6.4 run `/tmp/s64/full-4.txt`) |
| Stage 6.5 backend total | **284** | Verified in this stage (`npm test`, exit 0) |
| Net 6.3 → 6.4 | +24 | **Fully attributed** (see table) |
| Net 6.4 → 6.5 | +2 | New file `backend/tests/stage6-5-friendly-hidden.test.js` |
| Net 6.3 → 6.5 | +26 | Attributed |

## Method

1. The test runner's TAP output does not contain file names, so per-file counts for Stage 6.3 cannot be read from the historical run.
2. The reconciliation therefore compares **test names**. The 258-test Stage 6.3 output and the 282-test Stage 6.4 output were each reduced to their list of test names, then compared (`evidence-stage6.5/test-names-*.txt`).
3. Every name that appears only in the Stage 6.4 output was searched for in `backend/tests/**`. Template-literal names (`unsupported role "${name}"`) were matched by hand.
4. Per-file counts for the current tree were measured by running every file separately (`evidence-stage6.5/backend-per-file-run.txt`).

Limitation: the Stage 6.3 per-file counts were not recovered from a historical run. The Stage 6.3 test-file state was not captured as a full snapshot. The historical comparison is by name, not by a byte-level reconstruction of the 6.3 tree.

## Name-level comparison (6.3 vs 6.4)

- Names in the 6.4 output not in the 6.3 output: **26**.
- Names in the 6.3 output not in the 6.4 output: **2**. Both are renames (below), so the real change is 26 − 2 = 24.
- Duplicate names: none in either run.

## Reconciliation table (Stage 6.3 → Stage 6.4 → Stage 6.5)

| Test group (file) | 6.3 | 6.4 | 6.5 | Difference 6.3→6.5 | Explanation |
|---|---|---|---|---|---|
| Legacy HIDE (`stage6-4-legacy-hide.test.js`) | 0 | 6 | 6 | +6 | New file in 6.4. Six names, all `HIDE:` prefixed, one per name in the file. |
| Unsupported-role authorization (`stage6-4-role-authorization.test.js`) | 0 | 7 | 7 | +7 | New file in 6.4. Two of the seven are generated from one source test (`editor`, `owner` loop). |
| Production environment (`stage6-4-production-env.test.js`) | 0 | 9 | 9 | +9 | New file in 6.4. Nine names, matching the Stage 6.4 report (9/9). |
| Migration safety, missing-table tests (`stage6-3-migration-safety.test.js`) | 7 | 9 | 9 | **+2** | **The two previously unattributed tests.** `hiddenTeacherIds: a missing teachers table means no profiles (empty set)` and `hiddenTeacherIds: a missing teacher_accounts table fails CLOSED (every profile hidden)`. Added to an existing Stage 6.3 file during Stage 6.4 fixture work. They are new names absent from the 6.3 output. The Stage 6.3 report (`STAGE6.3-TEST-REGRESSION.md`) lists this file as 7 tests, and 6 of the current 9 names are present in the 6.3 output. The 6.4 reports did not record this addition. |
| Renamed: migration safety (`stage6-3-migration-safety.test.js`) | 1 | 1 | 1 | 0 | `an id outside the demo list is never hidden, even with a demo-like name` (6.3) → `an id outside the demo list gets no demo flag, even with a demo-like name; it is hidden only by the approval rule` (6.4). Same test, renamed. |
| Renamed: seed policy (`stage6-seed-policy.test.js`) | 1 | 1 | 1 | 0 | `unset NODE_ENV creates no fixtures either (...)` (6.3) → `unset NODE_ENV: the server refuses to start and creates no database; ...` (6.4). Same test, renamed for the new behaviour. |
| Friendly-group hidden teacher (`stage6-5-friendly-hidden.test.js`) | 0 | 0 | 2 | +2 | New in **Stage 6.5**. Regression for a second booking entry point found during this stage's review. |
| Existing regression, all other files | unchanged | unchanged | unchanged | 0 | Per-file counts for the remaining files were measured in 6.5 and sum to the total with the groups above (see below). |
| **Total** | **258** | **282** | **284** | **+26** (6.3→6.5) | 24 (6.3→6.4) + 2 (6.4→6.5) |

Check: 6.3 total 258 + 6 + 7 + 9 + 2 + 2 (new in 6.5) = 284. Renames contribute 0. ✔

## Verified current count (Stage 6.5)

Command: `cd backend && npm test` (runs `node --test tests/*.test.js`).

- Exit code: **0**
- Total tests: **284**
- Passed: **284**
- Failed: **0**
- Skipped: **0**
- Todo: **0**
- Cancelled: **0**

Per-file run (every file run separately, every exit code 0): 32 files, 284 tests, 284 pass, 0 fail, 0 skipped. Evidence: `evidence-stage6.5/backend-per-file-run.txt`, `evidence-stage6.5/backend-npm-test-full-run.txt`.

## Test assertions

No assertion was changed in Stage 6.5 to achieve a passing count. The only test change in this stage is the addition of `stage6-5-friendly-hidden.test.js`.

## Notes on the 6.4 reporting

- Stage 6.4 reported "two additional tests remain unattributed". They are now attributed to the two `hiddenTeacherIds` missing-table tests in `stage6-3-migration-safety.test.js`.
- The Stage 6.4 reports are historical and were not edited. This report supersedes their open item.
