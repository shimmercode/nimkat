# STAGE 6.2 — Regression

## Baseline (recorded before any Stage 6.2 change)
- Branch: `arena/6dad5e75-nimkat`
- HEAD: `4901124c3b098c23ab8497e23c3b8f6ba62f0027`
- Status: `/tmp/s62/status-before.txt` (111 entries)
- Lockfiles: `/tmp/s62/lock-before.sha256`
- Stage 5/6/6.1 reports: `/tmp/s62/docs-before.sha256` and `/tmp/s61/docs-baseline.sha256`
- Source hashes: `/tmp/s62/src-before.sha256`

## After changes

| Check | Result | Label |
|---|---|---|
| Full backend suite (`npm test`) | **241 / 241 pass**, 0 skipped | automated-test verified |
| Stage 6.2 legacy migration | 3/3 | automated-test verified |
| Stage 6.2 teacher legacy | 6/6 | automated-test verified |
| Stage 6.2 bootstrap TTY (pty) | 4/4 | runtime verified |
| Stage 6.2 NGL authorization matrix | **22/22** | automated-test verified |
| NGL game suite | 14/14 | automated-test verified |
| NGL reconciliation and concurrency | 5/5 | automated-test verified |
| Stage 6 seed policy | 4/4 | automated-test verified |
| Product recovery | 3/3 | automated-test verified |
| Stage 6 bootstrap | 12/12 | automated-test verified |
| Frontend `tsc --noEmit` | exit 0 | automated-test verified |
| Frontend `vitest run` | 6 files, 24/24 | automated-test verified |
| Frontend `npm run build` | exit 0 | automated-test verified |
| Production server route check (HTTP) | `/league*` and `/admin/games` → 200 | runtime verified (HTTP only) |
| Browser UI checks | blocked (Chromium download unavailable) | blocked |

## Mutation check
Six controls removed one at a time in disposable copies; each matching test failed. A no-op control passed as expected. See NGL-AUTHORIZATION.

## Test changes (disclosed, none weakened)
1. `tests/product-recovery.test.js`: teacher 1 is a demo record and is now expected 404. Owner-visible.
2. `tests/services.test.js` (Stage 5 file): one assertion. A *pending* teacher's availability now returns 404 publicly instead of an empty list. The approved-only behaviour is still asserted. Owner-visible.
3. `tests/gameleague.test.js` test 9 and `gameleague-reconciliation.test.js`: rewritten for the NGL cash policy (`walletToman` always 0).
4. A visibility-filter bug was found and fixed in `hiddenTeacherIds`. The query now tolerates a database without those tables (previously it threw and broke the reviews and availability tests).

## Lockfiles and unrelated changes
- `backend/package-lock.json` and `frontend/package-lock.json` hashes match the baseline. Git shows no lockfile change. Identical copies exist under the tracked `releases/` tree; their hashes also match.
- No file was deleted or renamed. Nothing in git status disappeared; the changes are additions and the edits listed in this document.
- `docs/` Stage 5, 6 and 6.1 reports: **30 / 30 hashes match** (no change).
- No commit, push, merge, release, deploy or Render change.

## Not run
- Full Playwright end-to-end suite (`test:e2e`): blocked, no browser. **Owner action required.**
