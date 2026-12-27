# Stage 6.7 Continuation — Release Documentation Corrections (D1)

Decision D1 (owner, already made): `releases/nimkat-final-release/` is a **frozen historical archive**, **non-authoritative** for future delivery, and not 1:1 synchronized with the repository root. It is not reapproved here.

## Archive integrity

| Check | Result |
|---|---|
| Archive files byte-for-byte unchanged | Yes. `git status` shows no change under the archive (`git diff --name-only HEAD -- releases` = 0 tracked changes). |
| `SHA256SUMS` in archive | 323 OK (unchanged) |
| Untracked files inside the archive | 0 |
| Sibling notice added | `releases/ARCHIVE-STATUS-NOTICE.md` (untracked, outside the archive folder). It states the archive is frozen, historical, not authoritative, and must not be used to install or deploy. The archive's own files are untouched. |

## Documents corrected (wording only; historical content preserved)

Each corrected file has a bilingual status note stating the archive is historical and non-authoritative:

1. `docs/release/FINAL-REPOSITORY-AND-VERSION-MAP.md`
2. `docs/release/FINAL-RECOVERY-AUDIT.md`
3. `docs/release/FINAL-CHANGELOG.md`
4. `docs/technical/validation/product-recovery-20261025/FINAL-RECOVERY-REPORT.md`
5. `docs/master-review/MASTER-REPOSITORY-REVIEW.md`
6. `docs/ui-ux-acceptance/FINAL-UI-UX-ACCEPTANCE.md`

Consequence: the Stage 6.5 manifest entries for `MASTER-REPOSITORY-REVIEW.md` and `FINAL-UI-UX-ACCEPTANCE.md` no longer match. This is the expected documented correction, recorded in `preservation-check.txt`.

## Inspected, no change required

- `.gitignore` line 37 ignores `releases/nimkat-final-release/backend/data/`. This is a path-scoped runtime-data ignore and contains no claim about authority. Not modified.

## Not changed by this stage

- `docs/deploy.md` and `docs/release/FINAL-DEPLOYMENT-AND-ROLLBACK.md` appear in the tracked diff from earlier stages. They were not part of this continuation's correction list and were not edited here.

## Classification

- Implemented: wording corrections in six documents; sibling notice.
- Inspected-only: `.gitignore`.
- Not-run: no documentation build check exists for these files.
