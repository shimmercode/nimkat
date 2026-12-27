# Stage 6.6 — F2: Release Bundle Authority (`releases/nimkat-final-release/`)

**Classification: INDETERMINATE → BLOCKED — OWNER CONFIRMATION REQUIRED.**

Read-only investigation. The bundle was not edited, rebuilt, re-zipped, re-versioned, or deleted.

## Evidence for "intended" (a live delivery copy)

- `docs/release/FINAL-REPOSITORY-AND-VERSION-MAP.md` (lines 10 and 32) describes the bundle as a "synced delivery package" that is a 1:1 copy of the root, with `SHA256SUMS`.
- The bundle's own `SHA256SUMS` verifies: **323 OK**, 0 failures (`sha256sum -c`, read-only).
- It is tracked in Git (324 paths).

## Evidence for "historical" (a frozen v1.10.0 snapshot)

- The bundle's own `FINAL_HANDOVER.md` and `FINAL_RELEASE_REPORT.md` describe a completed, frozen handover.
- The version map records the bundle as synced to an earlier state and lists versions by tag and commit.

## Evidence of drift (the two claims conflict)

- The version map says the bundle is 1:1 with the root. It is not:
  - 16 differing entries under `backend/src` versus the root, including `db.js`, `auth/index.js`, `commerce/friendly.js`, `payments/index.js`, `panel/index.js`, and the education modules.
  - `runtime-env.js` (the Stage 6.4 startup gate) is **absent** from the bundle.
  - Root-only paths: `legacy-data-migration.js`, `auth/default-accounts.js`, `modules/gameleague/` (see the baseline report for the untracked-path note).
- `docker-compose.yml` line 7 and `Dockerfile.backend` line 9 set `NODE_ENV=production` (repository text; not evidence of live configuration).
- The version map states **291** files in `SHA256SUMS`; the file has **323** lines. The count in the map is stale.

## Why this is indeterminate

The documents assert both an intended synchronised copy and a frozen historical release, and the code shows that the bundle has diverged from the root. The directive requires classification as "historical" or "intended" to be decided by evidence; the evidence does not decide it. The owner must state whether the bundle is:

1. a frozen historical release (then it should be labelled and the 1:1 claim retired), or
2. an intended delivery copy (then it must be re-synchronised by an approved future stage, which this stage does not perform).

**Question for the owner:** Is `releases/nimkat-final-release/` a frozen historical v1.10.0 snapshot, or a delivery copy that must track the root? Until answered, the bundle's `NODE_ENV=production` files and its missing startup gate must not be relied on for any deployment.
