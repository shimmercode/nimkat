# STAGE 6.5 — PRESERVATION MANIFEST

## Baseline

- Branch: `arena/6dad5e75-nimkat`. HEAD: `4901124c3b098c23ab8497e23c3b8f6ba62f0027` (unchanged).
- Working-tree status at Stage 6.5 start (`git status --porcelain=v1 -uall`): **191 entries**. Recorded before any Stage 6.5 change.
- Tracked modified files at start: **26**, `524 insertions(+), 484 deletions(-)`. Unchanged at end of stage (verified).
- Stage 6.4 reported 183. The difference of 8 is the eight `STAGE6.4-*.md` reports written after the 6.4 manifest snapshot. Verified by path comparison.
- Pre-stage SHA-256 list for all 191 paths: `evidence-stage6.5/sha256-pre-stage6.5.txt`.

## Result

| Category | Count |
|---|---|
| Entries present at Stage 6.5 start | 191 |
| Of these, changed during Stage 6.5 | **0** |
| Of these, unchanged at end | **191** |
| Paths removed | 0 |
| New paths added in Stage 6.5 (hashed in the table) | **29** |
| New paths added in Stage 6.5 (including this manifest and the post-stage list, not hashed in themselves) | **31** |
| Final working-tree status entries (`git status -uall`, written at the time of this manifest) | **222** (191 + 31) |
| Tracked files changed during Stage 6.5 | **0** |
| Lockfiles changed | **0** (`backend/package-lock.json`, `frontend/package-lock.json`, and the two copies under `releases/nimkat-final-release/` match pre-stage hashes) |
| Product code changed | **0** |
| Historical reports rewritten (Stage 5 to 6.4) | **0** |

The 31 new paths are: the test file, seven Stage 6.5 reports (the final-acceptance report is among them), this manifest, the post-stage hash list, and the evidence folder. The 29 hashed rows exclude this manifest and the post-stage list.

Post-stage full hash list: `evidence-stage6.5/sha256-post-stage6.5.txt` (220 entries, computed before the manifest and the post-stage list file were written; those two files are listed here but are not in their own list).

## Files added in Stage 6.5 (before → after)

Before = not present at Stage 6.5 start, for every row. After = full SHA-256 at the time of this manifest.

| Path | Before | After (SHA-256) | Classification | Reason | Already modified before 6.5 |
|---|---|---|---|---|---|
| `backend/tests/stage6-5-friendly-hidden.test.js` | — (not present at Stage 6.5 start) | `a926d77ccd735fc1328d8dfcf52ae519eabef504f8e5c327b2d651cc1a302931` | Added test (regression) | Stage 6.5 owner-decision-1 regression: friendly-group booking route for hidden teachers (second booking entry point). No product code changed. | No |
| `docs/ui-ux-acceptance/STAGE6.5-BACKEND-TEST-RECONCILIATION.md` | — (not present at Stage 6.5 start) | `21132c6f61a7bd8a0608412dd10930f66518c2e03be31861ffb062da5a681825` | Report (required) | Stage 6.5 required report. | No |
| `docs/ui-ux-acceptance/STAGE6.5-BROWSER-E2E-ACCEPTANCE.md` | — (not present at Stage 6.5 start) | `4f51e9cdf5469295c676c763af7397c6c565f2a7bc6b6d90b8640440320aa74e` | Report (required) | Stage 6.5 required report. | No |
| `docs/ui-ux-acceptance/STAGE6.5-FINAL-ACCEPTANCE.md` | — (not present at Stage 6.5 start) | `ef261350ecfb16b87689fbb33550595fb31a9174cd814a20f5d401bbbccc5f25` | Report (required) | Stage 6.5 required report. | No |
| `docs/ui-ux-acceptance/STAGE6.5-FULL-REGRESSION.md` | — (not present at Stage 6.5 start) | `a954f8d025f1db26995a0ee42f311f9ec444933e651143f9b215c95eaf1b763c` | Report (required) | Stage 6.5 required report. | No |
| `docs/ui-ux-acceptance/STAGE6.5-OWNER-DECISION-REGRESSION.md` | — (not present at Stage 6.5 start) | `b5fc9dbf6de67541ffb11daab266f54a7377613350316a2a19e435662f96da7b` | Report (required) | Stage 6.5 required report. | No |
| `docs/ui-ux-acceptance/STAGE6.5-PRODUCTION-ENVIRONMENT-VERIFICATION.md` | — (not present at Stage 6.5 start) | `12506556e2039216bd573ec3a3f8654989b6ae548a46cc63a983c7cc33586f54` | Report (required) | Stage 6.5 required report. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/backend-npm-test-exit.txt` | — (not present at Stage 6.5 start) | `418a5c17f33c70e99b0cc0a07fce69191489cfedc94164bfa903785777c5bd4b` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/backend-npm-test-full-run.txt` | — (not present at Stage 6.5 start) | `e9ad3f8a9c674d88655384f4e9e101c47c5e2decd1b4206ad8508ef67c7c798a` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/backend-per-file-run.txt` | — (not present at Stage 6.5 start) | `13a6ebbb64a78bbc6050c1cc5c0554402370fc64dfff013196a5ecb1a95006c8` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/fp.js` | — (not present at Stage 6.5 start) | `6e76e522beffc0e1517264ba80e231dba1c2959b6815a4c01c64a15102ea1106` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/friendly-probe-output.txt` | — (not present at Stage 6.5 start) | `006b9ac49b3bb0cbabaff3d6632bb95ef13094342a49267f8d02c3b1ce1fdb91` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/frontend-build-output.txt` | — (not present at Stage 6.5 start) | `875c157746a4257b150cf8bd0fb7ba626cfea3ada4ec43f6e6a300763aa8ea9c` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/frontend-tsc-output.txt` | — (not present at Stage 6.5 start) | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/frontend-vitest-output.txt` | — (not present at Stage 6.5 start) | `a250b45a83d69fed4823c90ec02195c3be9314e23a18e140538714862925d463` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/mutation-M1-M10-results.txt` | — (not present at Stage 6.5 start) | `fd282bfae91383872be54a5fd8701b241d070c3b5fc9559c9503fd7533484e32` | Evidence (copied Stage 6.4 result) | Copy of a Stage 6.4 mutation result file. Not a new result. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/mutation-M11-M15-results.txt` | — (not present at Stage 6.5 start) | `07209e31da9d42f9307e6abfb167417899b0614272a8b90757132a8e12d4f03a` | Evidence (copied Stage 6.4 result) | Copy of a Stage 6.4 mutation result file. Not a new result. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/mutation-M16-approval-removed-friendly-test.txt` | — (not present at Stage 6.5 start) | `b8bda41f70b9735e48dfca3da8f5336be7bb51d71a81d7a8c2b0af4dfaed53e0` | Evidence (copied Stage 6.4 result) | Copy of a Stage 6.4 mutation result file. Not a new result. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/mutation-M17-quote-guard-removed-friendly-test.txt` | — (not present at Stage 6.5 start) | `e5712c92c19790d3a45cf77d1477b2a156c3c731f6f1ddba8febfa49cd9f5e7b` | Evidence (copied Stage 6.4 result) | Copy of a Stage 6.4 mutation result file. Not a new result. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/mutation-M18-both-guards-removed-friendly-test.txt` | — (not present at Stage 6.5 start) | `4cebf64e09ab5be448f4558684d5a8325262fcbf62dcbdc0f2b91c75b02f6dab` | Evidence (copied Stage 6.4 result) | Copy of a Stage 6.4 mutation result file. Not a new result. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/playwright-list-output.txt` | — (not present at Stage 6.5 start) | `cc62b2208ce720d51947d5ea2a6e4c377bfa11554bae83cdf59db1d1f0c45ff7` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/probe-friendly.js` | — (not present at Stage 6.5 start) | `99dec04f1cf5f2791ffb1fb9e4603d57a75e31409481bb5ba989cd1cddd4707e` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/runtime-matrix-output.txt` | — (not present at Stage 6.5 start) | `f52e833204987b67f0126d8c9da93a6b099e4dbd2128bbe1624a860ff7e9aa5d` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/runtime-matrix.sh` | — (not present at Stage 6.5 start) | `36c308fd6f490873a693bab5f81c89619fec9f2330b3ae51ecda54ea611b6223` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/sha256-pre-stage6.5.txt` | — (not present at Stage 6.5 start) | `e33af57408c1c1a9938a30ca8514c76cde95a17f59152e4f2df71cd32b72e52c` | Evidence (hash list) | Pre-stage SHA-256 list of the 191 status paths at Stage 6.5 start. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/test-names-added-6.4-vs-6.3.txt` | — (not present at Stage 6.5 start) | `b2b3c3ff3c13cca4777c59a8aa5ab30e839ac87aba0c0d5e47327468eebd6329` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/test-names-removed-6.4-vs-6.3.txt` | — (not present at Stage 6.5 start) | `9fa68475c56de64f15ac417a59ba2984634990b714bcb76555fa0059db1ddbc1` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/test-names-stage6.3.txt` | — (not present at Stage 6.5 start) | `bef8229778e1018121345da52fcb81644c5f2ef2dd4f8faf97df12f4928a9c52` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/test-names-stage6.4.txt` | — (not present at Stage 6.5 start) | `7a195ae4b0d68ea41e7bc55ef21df11b5ac0c42063866aa1433ade2b1ace2b5c` | Evidence | Stage 6.5 command output or script, copied from /tmp for auditability. | No |
| `docs/ui-ux-acceptance/STAGE6.5-PRESERVATION-MANIFEST.md` | — | self (not hashed in itself) | Report (required) | This manifest. | No |
| `docs/ui-ux-acceptance/evidence-stage6.5/sha256-post-stage6.5.txt` | — | self (not hashed in itself) | Evidence (hash list) | Post-stage SHA-256 list. | No |

## Files changed during Stage 6.5

None. Every one of the 191 pre-existing status paths has an identical SHA-256 before and after (see `sha256-pre-stage6.5.txt` and `sha256-post-stage6.5.txt`). The 26 tracked modified files from Stage 6.4 remain as they were.

## Stage 6.4 historical files

The eight `STAGE6.4-*.md` reports, the Stage 6.3 reports, and all Stage 5 and 6.1–6.2 reports are present in the 191 unchanged entries. None was edited in Stage 6.5.

## Caveat on the hash scope

- The list covers every path reported by `git status --porcelain=v1 -uall`. Ignored files (for example `node_modules`) and files outside the tracked and untracked set are outside this list.
- The Stage 6.4 `full` run and the Stage 6.5 runs created temporary data under `/tmp` only. These are not in the repository.
