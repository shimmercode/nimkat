# STAGE 6.7 — Scope and Baseline

**Branch:** `arena/6dad5e75-nimkat` · **Base HEAD:** `4901124c3b098c23ab8497e23c3b8f6ba62f0027`
**Status vocabulary used in all Stage 6.7 reports:** implemented · tested-passed · tested-failed · inspected-only · not-run · blocked · awaiting-owner-evidence

## Scope (from the Stage 6.7 directive)
- Workstream A: a non-demo approved-teacher fixture, disposable isolated test DB only, via the real onboarding + admin review path.
- Workstream B: dependency inventory of the four Playwright specs (no spec edits in this stage).
- Workstream C: browser runtime inspection; no download or install without separate owner approval.
- Production NODE_ENV: sanitized evidence request only.
- Out of scope and not done: commit, push, merge, tag, release, deploy, Render/VPS/production DB access, secrets, Stage 7, homepage or teacher-content edits, HIDE/role/auth/security changes, frozen-bundle edits.

## Baseline (verified at start, read-only)
| Check | Result |
|---|---|
| Branch / HEAD | `arena/6dad5e75-nimkat` / `4901124c…` (match) |
| Staged files | 0 |
| Stashes | 0 |
| Tracked-modified (pre-stage, cumulative from earlier stages) | 27 |
| `git status -uall` | 284 entries at stage end (see `evidence-stage6.7/baseline-git-state.txt`) |
| Ignored project-local entries | `backend/data/`, `backend/node_modules/`, `backend/tests/support/__pycache__/`, `frontend/.next/`, `frontend/node_modules/`, `frontend/tsconfig.tsbuildinfo` (not touched) |

**Note on an early baseline error:** the first `sha256sum -c` run used the wrong base directory and reported "No such file". Re-run from each manifest's own base directory: all OK. This was not a preservation failure.

## Inspected-only
- Earlier-stage `friendly.js` prefix `6ac9d5ca3ccc970a` unchanged in this stage.
