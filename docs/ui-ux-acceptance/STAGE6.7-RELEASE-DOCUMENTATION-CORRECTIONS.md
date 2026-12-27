# STAGE 6.7 — Release Documentation Corrections (D1)

**Decision D1 (owner, binding):** `releases/nimkat-final-release/` is a historical, frozen archive. It is not authoritative for future delivery and must not be used for a new production installation or release. Its contents remain byte-for-byte unchanged.

## Inventory (re-run in this continuation)
Searched current docs for `source of truth`, `1:1`, `همگام`, `synchron`, `nimkat-final-release`, `production-ready`, `authoritative`. Excluded historical STAGE6.3–6.7 reports.

| Document | Kind | Misleading claim | Action | Status |
|---|---|---|---|---|
| `docs/release/FINAL-REPOSITORY-AND-VERSION-MAP.md` | current map | "بستهٔ تحویل همگام‌شده ۱:۱"; "۲۹۱ فایل"; section 3 item 2 "اکنون ۱:۱" | Lines corrected in place; top correction block; history rows preserved | implemented · inspected-only (text) |
| `docs/release/FINAL-RECOVERY-AUDIT.md` | audit | line 7 "همگام‌شده ۱:۱ با archive" as source of truth | Line 7 corrected; top block; BUG-01 finding preserved | implemented |
| `docs/release/FINAL-CHANGELOG.md` | changelog | line 40 "همگام‌سازی کامل" (v1.3.0 entry) | Historical: top correction block; entry text preserved | implemented |
| `docs/technical/validation/product-recovery-20261025/FINAL-RECOVERY-REPORT.md` | dated validation report | line 16 "همگام‌سازی شده" | Historical: top correction block | implemented |
| `docs/master-review/MASTER-REPOSITORY-REVIEW.md` | dated review | line 55 duplication risk "owner should confirm" | Top correction block (question answered by D1) | implemented |
| `docs/ui-ux-acceptance/FINAL-UI-UX-ACCEPTANCE.md` | acceptance report | item 5 open question on source of truth | Item struck through (original kept) and answer added | implemented |
| `.gitignore` line 37 | ignore rule | ignores the archive's `backend/data/` | Not misleading; unchanged | inspected-only |
| `docs/RUN-XAMPP.md` | run guide | "production-ready" | States the opposite (does **not** make it production-ready); unchanged | inspected-only |
| `releases/nimkat-final-release/FINAL_HANDOVER.md`, `FINAL_RELEASE_REPORT.md`, and bundle copies of the docs above | archive contents | make the claims | **Cannot be edited** (archive frozen) | blocked by D1 constraint; mitigated by the sibling notice below |

## New sibling notice (outside the archive)
`releases/ARCHIVE-STATUS-NOTICE.md` states: the archive is frozen and historical; it is not 1:1 with the root (16 backend entries differ; `runtime-env.js` absent); do not use it for production; future delivery requires independent build, manifest, security and acceptance verification. It lives beside the archive directory, not inside it.

## Verification
- Bundle: `git status -- releases/nimkat-final-release` → 0 entries; `SHA256SUMS` (bundle-dir base) → 323 OK; follow-up manifest → 324 OK.
- Edited files are listed in `evidence-stage6.7-continuation/sha256-continuation-changed.txt`.
- Historical reports (STAGE6.3–6.6) unchanged: 0 tracked diffs.
- Historical hashes: the Stage 6.5 manifest records two of the edited documents; the mismatch is expected and documented (see baseline report).
- Release workflows: `.github/workflows/` contains no reference to `releases/` or the archive name; **not modified**.

## Not done (by scope)
- No new release artifact, tag, or publication.
- No change to release scripts or workflows.
- No deletion of historical documentation.

## Status
Current-document corrections: **implemented**. Archive contents: **unchanged (tested-passed)**. Owner acknowledgement of the corrections: **awaiting-external-evidence** (not required by D1; listed for review).
