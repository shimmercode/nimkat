# STAGE 6.4 — PRESERVATION MANIFEST

Counts were recalculated from the repository in this stage. The earlier figures (169 status entries, 21 tracked files, 465+/476-) are **not** reused as assumptions.

## Why the counts differ from earlier stages

- Stage 6.3 reported 169 status entries; that figure predated the last four 6.3 reports. The true end-of-6.3 count was **173** (`/tmp/s64/status-before.txt`, `git status -uall`).
- Stage 6.4 starts from **173** entries and 21 tracked modified files (465 insertions, 476 deletions).
- At the end of Stage 6.4: **183** status entries (`git status -uall`), **26** tracked modified files (**524 insertions, 484 deletions**).
- 183 = 173 baseline paths + 10 new paths. No baseline path was removed from the changed set.

## Method

- Baseline hashes: `/tmp/s64/pre64.sha256` (173 paths, recorded before any Stage 6.4 edit).
- Current hashes: `sha256sum` on the same paths, plus the 10 new paths.
- Git blob hashes were used for the homepage files, which were not in the baseline list because they were unchanged.

## Changed since baseline (9 files, hash before → after)

| SHA-256 before (12 hex chars) | SHA-256 after (12 hex chars) | Path |
|---|---|---|
| c316c7d4bcd1 | 279d0fe25c3e | backend/src/legacy-data-migration.js |
| 118655e05709 | 65d4e31670bf | backend/src/modules/auth/index.js |
| e8253fc7fc0b | dab9f57dc6e5 | backend/src/server.js |
| 1601c2482a31 | ce1e699bd0b4 | backend/tests/product-recovery.test.js |
| 21c8ef6fe95d | 410da60f42e2 | backend/tests/services.test.js |
| 97fd5966d327 | 7d2466b0d2f0 | backend/tests/stage6-2-legacy-migration.test.js |
| 03ec09bbf328 | effa77a1fb27 | backend/tests/stage6-3-migration-safety.test.js |
| 02dacac874a1 | f5cfdddaab55 | backend/tests/stage6-bootstrap.test.js |
| 66c9228656a4 | a75d3aa5549a | backend/tests/stage6-seed-policy.test.js |

## New since baseline (10 paths, hash after)

| SHA-256 after (12 hex chars) | Path |
|---|---|
| 210fe21c8f2e | backend/.env.example |
| 4c924892b004 | backend/package.json |
| f8257fd51546 | backend/src/runtime-env.js |
| 08c5160bb191 | backend/tests/stage6-4-legacy-hide.test.js |
| f0c31f33cbff | backend/tests/stage6-4-production-env.test.js |
| 8e25fb34217b | backend/tests/stage6-4-role-authorization.test.js |
| 6f6d8bfa2b0a | docs/deploy.md |
| 2ba26a2526a2 | docs/release/FINAL-DEPLOYMENT-AND-ROLLBACK.md |
| f68fae100287 | frontend/tests/unit/homepage-static-preservation.test.ts |
| 1ed8cbc06610 | run-local.sh |

(Hashes shown are the first 12 hex characters of SHA-256; the full values are in the files named below. Full list of 183 paths: `/tmp/s64/paths-now-all.txt`; full SHA-256 values: `/tmp/s64/post64-files.sha256`.)

## Unchanged protected files

| Path | Baseline (git blob at HEAD) | Now |
|---|---|---|
| frontend/src/views/Home.jsx | b996f99fbe30 | b996f99fbe30 (identical) |
| frontend/src/blocks/home-blocks-1.jsx | d5935962a8b7 | d5935962a8b7 (identical) |

Lockfiles (`backend/package-lock.json`, `frontend/package-lock.json`, and the two copies under `releases/nimkat-final-release/`) match their pre-stage hashes.

## Not in scope and not touched

- Stage 5 reference (`refs/stage5/heads/arena/a0252607-nimkat`).
- Historical reports `docs/ui-ux-acceptance/STAGE6.3-*.md`, `STAGE5-*`, and earlier reports were not rewritten.
- No database file was modified. The inventory ran on a copy.

## Caveat

This manifest was taken before the eight `STAGE6.4-*.md` reports were written. Those eight reports and this manifest are the only additions after the snapshot.
