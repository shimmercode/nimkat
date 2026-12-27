# Stage 6.6 — Baseline and Preservation

Branch: `arena/6dad5e75-nimkat` (fixed; not renamed). HEAD: `4901124c3b098c23ab8497e23c3b8f6ba62f0027` (base commit). Stashes: 0. Staged files: 0. No commit, push, merge, tag, release, deploy, Render change, or production DB access was made in this stage.

## Baseline at stage start

- Status entries (`git status --short -uall`): **222** (191 pre-Stage-6.5 + 31 Stage-6.5 additions, reconciled in the Stage 6.6 check).
- Tracked modified files: **26** (+524 / −484).
- Stage 6.5 hash lists (`sha256-pre-stage6.5.txt`, `sha256-post-stage6.5.txt`): 411 entries checked, 0 mismatches.

## Changes made in Stage 6.6

| Path | Change | Why |
|---|---|---|
| `backend/src/modules/commerce/friendly.js` | Modified: hidden-teacher check answers 404 with the unknown-class message, before approval-state checks, on create, accept, and pay | F1 |
| `backend/tests/stage6-6-friendly-404.test.js` | New, 3 tests, disposable DB | F1 regression |
| `docs/ui-ux-acceptance/evidence-stage6.6/*` | New evidence | Evidence |
| `docs/ui-ux-acceptance/STAGE6.6-*.md` | New reports (7) | Required outputs |

Tracked diff after the stage: **27** files (+528 / −487). The only additional tracked file is `friendly.js`.

Status after the stage: **233** entries. Reconciliation: 222 + `friendly.js` + new test + 9 evidence files = 233.

## Preservation checks

- `friendly.js` before this stage (`/tmp/s66/friendly.before66.js`) equals HEAD by SHA-256 (`688e7981…`), so `git diff` is the real before-state.
- Stage 6.5 post-state hash list (`sha256-post-stage6.5.txt`): all entries re-verified, **0 mismatches**. Note: that list does **not** include `friendly.js`; its absence is why the 6.5 check passed. The Stage 6.6 hash list (`evidence-stage6.6/sha256-stage6.6-changed.txt`) covers the two files changed in this stage.
- Lockfiles: not modified in this stage.
- Frozen bundle `releases/nimkat-final-release/`: not modified, not rebuilt, re-zipped, or re-versioned (checked read-only; see the release-bundle report).
- Historical reports (`STAGE6.3-*`, `STAGE6.4-*`, `STAGE6.5-*`): not rewritten.
- Stage 6.5 evidence `probe-friendly.js` / `friendly-probe-output.txt` record hidden → 422 on the pre-6.6 code. That is historical and superseded for the hidden create/accept/pay path by the Stage 6.6 change; it was not edited.

## Untracked-path note

Two backend paths exist only in the working tree and are not tracked at HEAD: `backend/src/modules/gameleague/` and `backend/src/modules/auth/default-accounts.js`. They are not present in the frozen bundle. Their origin was not traced in this stage and they were not modified.
