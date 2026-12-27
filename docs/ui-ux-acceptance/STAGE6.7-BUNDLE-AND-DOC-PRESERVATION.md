# STAGE 6.7 — Frozen Bundle and Documentation Preservation

## Frozen bundle `releases/nimkat-final-release/` — preserved
| Check | Result | Status |
|---|---|---|
| Tracked diff vs HEAD | 0 | tested-passed |
| `git status` entries under bundle | 0 | tested-passed |
| File count | 324 | inspected-only |
| Run from bundle dir: `sha256sum -c` vs `evidence-stage6.6-followup/sha256-release-bundle-followup.txt` | 324 OK | tested-passed |
| Run from bundle dir: `SHA256SUMS` | 323 OK | tested-passed |

**Base-directory note:** the follow-up manifest uses `./`-relative paths. Run from the repo root it reports 281 OK, 28 FAILED, 15 missing (because the base is wrong). Run from the bundle directory it reports 324 OK. The manifest is correct; the base is the bundle directory.

No rebuild, overwrite, delete, rename, or sync was performed. The bundle is **not** classified as historical or superseded: that needs owner confirmation (Owner decision D1).

## Known bundle gap (from Stage 6.6 F2, unchanged)
The bundle lacks the Stage 6.4 production gate (`backend/src/runtime-env.js` absent) and has 16 backend entries that differ from the root. It is therefore not a current build of the repository.

## Documentation references (inspected-only; not edited in Stage 6.7)
These current documents describe the bundle as synchronized or as a source of truth, which is inaccurate per F2:
- `docs/release/FINAL-REPOSITORY-AND-VERSION-MAP.md` — claims 1:1 synchronization; stale count "291" (`SHA256SUMS` has 323 lines).
- `docs/release/FINAL-RECOVERY-AUDIT.md` — line 7 names the bundle as source of truth; BUG-01 at line 35.
- `docs/release/FINAL-CHANGELOG.md` — line 40 "همگام‌سازی کامل" (full synchronization).
- `docs/technical/validation/product-recovery-20261025/FINAL-RECOVERY-REPORT.md` — line 16.
- `docs/master-review/MASTER-REPOSITORY-REVIEW.md` — line 55 (duplication risk).
- `docs/ui-ux-acceptance/FINAL-UI-UX-ACCEPTANCE.md` — line 51.
- `.gitignore` — references the bundle.

**Not edited in this stage.** Correcting these is recommended, but editing them is a documentation change the directive does not authorize without owner approval (Owner decision D5). Historical Stage 6.3–6.6 reports were not touched.

## Homepage and approved static content — preserved
`frontend/src/views/Home.jsx`, `frontend/src/blocks/home-blocks-1.jsx`: diff 0. Owner KEEP decision respected.

## Specs, helpers, lockfiles, runtime code
- `frontend/tests/` (specs and helpers): diff 0 vs HEAD (no spec edited).
- `backend/package-lock.json`, `frontend/package-lock.json`: diff 0 vs HEAD.
- Stage 6.7 created only these new files: `backend/tests/support/nondemo-fixture.js`, `backend/tests/support/nondemo-fixture-cli.js`, `backend/tests/stage6-7-nondemo-fixture.test.js`, and the Stage 6.7 reports and evidence. No file under `backend/src` or `frontend/src` was written in this stage.
- `friendly.js` prefix `6ac9d5ca3ccc970a` (unchanged since Stage 6.6).

## Working-tree state
Tracked-modified 27 (cumulative, unchanged by this stage). Staged 0. Stashes 0. Ignored project-local entries untouched. Stage 6.7 did not commit, push, merge, tag, release, deploy, or stash.
