# STAGE 5 — Source and NGL Provenance

Status: **BLOCKED (source-integrity)**. NGL is NOT marked N/A. The previously accepted NGL implementation exists on remote refs that are NOT in the current branch lineage. Nothing has been merged or cherry-picked (owner approval required).

## Branch state at time of check
- Working branch: `arena/6dad5e75-nimkat`, base `main` @ `4901124c` (`4901124c3b098c23ab8497e23c3b8f6ba62f0027`).
- `main` root commit is `4901124c` (single-commit history reachable from HEAD).
- Stage 5 changes are uncommitted working-tree changes (no commit, push, release, or deploy).

## Provenance table

| # | Item | Previous / claimed implementation | Current location | Commit / artifact ID | Status | Exact evidence |
|---|------|-----------------------------------|------------------|----------------------|--------|----------------|
| 1 | NGL game-league engine | `backend/src/modules/gameleague/{engine.js (628 lines), games.js (321 lines, 10 game ids), index.js}` | Remote tag `v1.10.0` and remote head `arena/a0252607-nimkat` | tag commit `b24ef677` (2026-12-19, "NGL-08 … ALL 10 GAMES VERIFIED (104/104 checks)"); branch head `6612d3ac` (2026-12-21, "Release v1.10.0: commit install package assets") | **DIFFERENT SOURCE / NOT IN CURRENT BRANCH** | `git grep` on each ref: 39 NGL files on `a0252607`, 37 on `v1.10.0`. `merge-base` with HEAD is empty; neither NGL ref is an ancestor of HEAD. |
| 2 | NGL tests | `backend/tests/gameleague.test.js` (638 lines) | same refs | same | **PRESENT ON REMOTE, ABSENT FROM BRANCH** | Extracted `git archive refs/stage5/tags/v1.10.0 backend` to `/tmp/ngl/backend`, `npm ci` exit 0, `node --test tests/gameleague.test.js` → **14/14 pass** (log `/tmp/stage5/ngl-tests.txt`). Backend-only; not a browser run. |
| 3 | NGL reports | `docs/game-league/` NGL-00 charter through NGL-08 + screenshots | same refs | same | **PRESENT ON REMOTE, ABSENT FROM BRANCH** | `git ls-tree` on tag. NGL-08 cites HEAD `8142476`, evidence commit `0ccdd8b`; both objects exist locally (`git cat-file -t` → commit). |
| 4 | NGL frontend | `app/(game)/league/*`, `views/league/*`, `views/GameLeagueAdmin.jsx`, `styles/league.css` | remote refs only | same | **PRESENT ON REMOTE, ABSENT FROM BRANCH** | Not reviewed in this stage (no frontend extraction performed). |
| 5 | Release artifact | `dist/nimkat-release-145a3cc.zip` + `.SHA256SUMS.txt` | committed on remote head `a0252607` (`6612d3ac`) | root release commit `145a3cc` (2026-12-19, "Release blocker fix: one-time local admin bootstrap") | **PRESENT ON REMOTE** | `git show <head>:dist/nimkat-release-145a3cc.zip` written to `/tmp/stage5/art/rel.zip`: **sha256 `c6099046051b2d8aafed40b7dea55c25988c8edb73989c2a6b598d6ffc3df6ac` — matches claim**. Zip has 1,242 entries; 100 entries under `nimkat-release-145a3cc/backend/src/modules/gameleague/`, `backend/tests/gameleague.test.js`, `docs/game-league/`. Not extracted into repo. |
| 6 | Release attach workflow | `.github/workflows/attach-nimkat-release-assets.yml` | **current branch** (`main` @ 4901124) | commit `4901124` ("ci: add manual workflow to attach verified v1.10.0 assets") | **PRESENT, DEPENDS ON ABSENT SOURCE** | Workflow expects `dist/nimkat-release-145a3cc.zip`, verifies `c6099046…df6ac` with `sha256sum --check`, then uploads. The `dist/` path does not exist on the current branch (`ls dist` → absent). |
| 7 | NGL on current lineage | — | `HEAD`, `main` | `4901124` | **ABSENT** | `git log --all -S"NGL"` locally found no NGL code files; `ls-tree HEAD` has no `gameleague`, `game-league`, or `(game)` route. Only `/api/club/league` (disabled by default, `backend/src/modules/club/index.js:32`) and reference text `docs/reference/Nimkat-Club-Report.html:295` exist. |

## Remote refs inspected (read-only)
- `git ls-remote --heads origin`: `arena/4f156d38`, `arena/a0252607` (6612d3a), `arena/c1a746f9`, `arena/d83ad3cc`, `arena/fd828c54`, `main` (4901124).
- `git ls-remote --tags origin`: `v1.0.0` … `v1.10.0`.
- Fetched to `refs/stage5/heads/*` and `refs/stage5/tags/*` only (26 refs). These are not branches; do not delete. Working tree and existing refs unchanged (status count unchanged by fetch).
- Only `refs/stage5/heads/arena/a0252607-nimkat` and `refs/stage5/tags/v1.10.0` contain NGL/game terms.

## Assessment
- The NGL implementation claimed as accepted in earlier stages is real on the remote, with a checksum-verified release artifact and a passing backend unit suite (14/14 in isolation).
- It is **not** part of this branch. The branch's release workflow expects an artifact whose source lineage is not reachable from `main`. This is a **source-integrity blocker**.
- The NGL-08 browser and Chromium/Playwright claims were not re-executed here. They remain unverified.
- Earlier conclusion "NGL missing" is superseded: NGL is present on remote refs, not missing from the project.

## Decision required from owner (no action taken)
Choose one:
1. Approve cherry-pick or merge of NGL commits from `refs/stage5/tags/v1.10.0` (or `refs/stage5/heads/arena/a0252607-nimkat`) into this branch, with a review of the unrelated-history merge (`--allow-unrelated-histories` would be required; treat as a separate decision).
2. Approve re-basing NGL as a new change on the current branch from the artifact's source tree.
3. Decide the NGL feature is out of scope for this product line and mark it N/A with that owner decision recorded.

Until one of these is decided, NGL stays **BLOCKED (source-integrity)**.

## Commands run (read-only unless noted)
- `git ls-remote --heads origin`, `git ls-remote --tags origin`
- `git fetch origin '+refs/heads/*:refs/stage5/heads/*' '+refs/tags/*:refs/stage5/tags/*'` (refs only)
- `git grep` / `git ls-tree` / `git show` on NGL refs
- `git merge-base`, `git rev-list --max-parents=0`, `git cat-file -t`
- `git archive refs/stage5/tags/v1.10.0 backend | tar -x -C /tmp/ngl` (outside repo)
- `npm ci` and `node --test tests/gameleague.test.js` inside `/tmp/ngl/backend` (outside repo) → 14/14
- `git show refs/stage5/heads/arena/a0252607-nimkat:dist/nimkat-release-145a3cc.zip > /tmp/stage5/art/rel.zip`; `sha256sum` → `c6099046…df6ac`
