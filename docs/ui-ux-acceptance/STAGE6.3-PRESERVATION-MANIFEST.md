# STAGE 6.3 — Preservation manifest

## 1. Baseline (recorded before any Stage 6.3 change)

- Branch: `arena/6dad5e75-nimkat`
- HEAD: `4901124c3b098c23ab8497e23c3b8f6ba62f0027` (unchanged at end of stage)
- Working-tree entries before this stage: **156** (`/tmp/s63/status-before.txt`)
- Tracked diff before: `/tmp/s63/tracked-diff-before.patch` (106,716 bytes)
- Stage 5, 6, 6.1 and 6.2 deliverables: 63 files hashed (`/tmp/s63/docs-before.sha256`)
- Lockfiles: `/tmp/s62/lock-before.sha256` (2 distinct hashes, present in the tracked `releases/` copies too)

## 2. Result: status comparison

- **Removed entries:** none.
- **Added entries (new this stage):**
  - Backend: `backend/scripts/teacher-visibility-inventory.js`; `backend/tests/stage6-3-teacher-visibility.test.js`; `backend/tests/stage6-3-booking-visibility.test.js`; `backend/tests/stage6-3-migration-safety.test.js`; `backend/tests/stage6-3-ngl-ownership.test.js`.
  - Frontend: `frontend/tests/unit/ngl-nav-visibility.test.ts`.
  - Docs: `docs/ui-ux-acceptance/STAGE6.3-*.md` (8 files).
  - Frontend tracked files newly modified: `frontend/src/views/ClassDetail.jsx`, `ClassesSearch.jsx`, `TeacherProfile.jsx`. (`PanelLayout.jsx` was already modified before this stage, so it is not counted as new.)
- **Modified in this stage, already modified before:**
  - `backend/src/modules/scheduling/index.js` (schedule hidden check).
  - `backend/src/modules/payments/index.js` (quote hidden check; Stage 6.2 edit preserved).
  - `backend/src/legacy-data-migration.js` (untracked; narrowed catch).
  - `backend/tests/stage6-2-legacy-migration.test.js` (visible class for coupon checks; count and public-list assertions).
  - `backend/tests/stage6-2-ngl-authorization.test.js` (`editor` → `unknown-role`).
  - `frontend/src/layouts/PanelLayout.jsx` (`adminOnly` on `/admin/games`; filter). Main's changes preserved (see §4).

Final count: 156 + 13 new entries = **169** entries by `git status --short --untracked-files=all` (measured: 169). The 13 new entries are 3 modified tracked files and 10 untracked files.

## 3. Explanation of every changed file (this stage)

| File | Change | Why |
|---|---|---|
| `backend/src/modules/scheduling/index.js` | +2 lines: hidden-teacher 404 on class schedule | Discovery leak S1 |
| `backend/src/modules/payments/index.js` | +2 lines: hidden-teacher 404 in `quote()` | Booking leak S2 |
| `backend/src/legacy-data-migration.js` | `hiddenTeacherIds` now tolerates only missing tables | Robustness S3 |
| `backend/scripts/teacher-visibility-inventory.js` | new, read-only | Unlinked-profile decision input |
| `backend/tests/stage6-3-*.test.js` (4 files) | new | Coverage for the above and NGL ownership |
| `backend/tests/stage6-2-legacy-migration.test.js` | fixture class for teacher 50; quote/booking on it; count and public-list assertions | Demo class is hidden; coupon coverage preserved |
| `backend/tests/stage6-2-ngl-authorization.test.js` | `editor` → `unknown-role` | Honest role category |
| `frontend/src/views/ClassesSearch.jsx` | fallback teacher list removed; `'مدرس'` name fallback | S4 |
| `frontend/src/views/ClassDetail.jsx` | neutral name fallback; link has no demo fallback id | S5 |
| `frontend/src/views/TeacherProfile.jsx` | neutral name fallback | S5 |
| `frontend/src/layouts/PanelLayout.jsx` | `adminOnly` on `/admin/games`; filter | S6 |
| `frontend/tests/unit/ngl-nav-visibility.test.ts` | new render test | Role visibility |
| `docs/ui-ux-acceptance/STAGE6.3-*.md` | new reports | Deliverables |

Temporary material outside the repository (not part of the tree): `/tmp/s63/*` (mutation copies, probes, inventory output, production copy).

## 4. Preservation of pre-existing work

- `frontend/src/layouts/PanelLayout.jsx`: Main's pre-existing changes are intact. The stage's diff against its pre-stage copy (`/tmp/s63/PanelLayout.before63.jsx`) is 4 lines: the `adminOnly` attribute, the filter expression, and a comment.
- `frontend/src/app/layout.tsx`: not modified in this stage. Its only diff against HEAD is Main's `kit.css` line (verified as part of the Stage 6.2 tracked patch).
- Stage 5, 6, 6.1 and 6.2 reports: 63 of 63 hashes unchanged.
- Lockfiles: unchanged (hashes match baseline; Git reports no change).
- No deletion or rename of any tracked or untracked file.
- No destructive Git action (no reset, clean, stash, checkout, or restore). No commit, push, merge, tag, release or deploy.
- Historical financial, wallet, settlement, booking, review, class, teacher and audit rows: not deleted or rewritten (counts identical in the production-copy test, see `STAGE6.3-MIGRATION-SAFETY.md`).
- Files hash record: `/tmp/s63/stage63-changed.sha256` (16 files).

## 5. Verification commands for the owner

```
git status --short --untracked-files=all | wc -l
git rev-parse HEAD        # must equal 4901124c3b098c23ab8497e23c3b8f6ba62f0027
sha256sum -c <docs manifest>   # Stage 5/6/6.1/6.2 reports unchanged
```
