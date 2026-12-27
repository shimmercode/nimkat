# Stage 6.6 Follow-up — F2 Release Bundle Decision Brief

**Status: OWNER DECISION REQUIRED.** Read-only. The bundle was not edited, rebuilt, re-zipped, re-versioned, re-hashed in place, or deleted. Its checksums and documentation are unchanged.

## 1. Identification

- Bundle path: `releases/nimkat-final-release/` (tracked in Git; `git diff HEAD -- releases` is empty).
- Bundle files: 324 (checksum manifest: `evidence-stage6.6-followup/sha256-release-bundle-followup.txt`).
- Package versions inside the bundle: `backend/package.json` `1.0.0`, `frontend/package.json` `0.1.0`.
- Handover (`FINAL_HANDOVER.md`): describes a self-contained, reproducibility-audited package. Its audit sections show internal checks passed: `SHA256SUMS` verified; build and tests run in an isolated environment; Docker and nginx run marked BLOCKED.
- The label "v1.10.0" is not stated inside the bundle. It appears in the repository's release workflow name and in `docs/ui-ux-acceptance/STAGE5-SOURCE-PROVENANCE.md`, which refers to a tag range `v1.0.0 … v1.10.0`. The bundle is not identified in those sources as the v1.10.0 artifact.

## 2. Evidence for the 1:1 sync claim

- `docs/release/FINAL-REPOSITORY-AND-VERSION-MAP.md` line 10: "بستهٔ تحویل همگام‌شده … (کپی ۱:۱ و همگام با ریشهٔ مخزن همراه با `SHA256SUMS`)" (synchronised delivery package; 1:1 copy, in sync with the repository root, with `SHA256SUMS`).
- Same file, line 32: the bundle is "بستهٔ تحویل مستقل داخل مخزن که اکنون ۱:۱ با … `backend` و `frontend` همگام‌سازی شده" (an independent delivery package in the repository, now 1:1 with `backend` and `frontend`).
- `docs/release/FINAL-RECOVERY-AUDIT.md` line 7 and `docs/technical/validation/product-recovery-20261025/FINAL-RECOVERY-REPORT.md` line 16 repeat the 1:1 claim.
- Internal checksums: `sha256sum -c SHA256SUMS` in the bundle returns **323 OK**, 0 failures. This shows internal consistency only; it does not show sync with the root.

## 3. Evidence contradicting the 1:1 claim

- `diff -rq releases/nimkat-final-release/backend/src backend/src` shows **16 differing entries**:

| # | Entry | Type |
|---|---|---|
| 1 | `backend/src/db.js` | files differ |
| 2 | `backend/src/modules/auth/index.js` | files differ |
| 3 | `backend/src/modules/commerce/earnings.js` | files differ |
| 4 | `backend/src/modules/commerce/friendly.js` | files differ |
| 5 | `backend/src/modules/education/availability.js` | files differ |
| 6 | `backend/src/modules/education/materials.js` | files differ |
| 7 | `backend/src/modules/education/reviews.js` | files differ |
| 8 | `backend/src/modules/panel/index.js` | files differ |
| 9 | `backend/src/modules/payments/index.js` | files differ |
| 10 | `backend/src/modules/scheduling/index.js` | files differ |
| 11 | `backend/src/modules/scheduling/onboarding.js` | files differ |
| 12 | `backend/src/server.js` | files differ |
| 13 | `backend/src/legacy-data-migration.js` | only in root |
| 14 | `backend/src/modules/auth/default-accounts.js` | only in root |
| 15 | `backend/src/modules/gameleague/` | only in root |
| 16 | `backend/src/runtime-env.js` | only in root |

- The version map and the bundle's own documents describe a 1:1 copy. The root and the bundle differ in 16 backend entries, so the claim is not true at this commit.
- The version map says `SHA256SUMS` lists **291** files. The file has **323** lines. The map's count is stale.

## 4. Startup gate: absent, and how it was verified

- `runtime-env.js` is absent from the bundle: `ls releases/nimkat-final-release/backend/src/runtime-env.js` → no such file; `diff -rq` lists it as "only in root".
- `assertRuntimeEnv` appears 0 times in `releases/nimkat-final-release/backend/src/server.js`.
- The bundle's `docker-compose.yml` (line 7) and `Dockerfile.backend` (line 9) set `NODE_ENV: production` / `ENV NODE_ENV=production`. This is repository text, not evidence of a running configuration.

## 5. Current operational use: repository evidence

- No root workflow, script, compose file, or Dockerfile references the bundle path. Searched: `.github/`, `scripts/`, `run-local.sh`, `run-local.ps1`, `run-local.bat`, `docker-compose.yml`, and `Dockerfile*`. Result: no references.
- The only release workflow, `.github/workflows/attach-nimkat-release-assets.yml` (manual `workflow_dispatch`), checks out `dist/nimkat-release-145a3cc.zip` from ref `arena/a0252607-nimkat`. It does not use the bundle directory. `dist/` is absent from this checkout.
- The bundle contains a nested `.github/workflows/ci.yml`. GitHub runs workflows only from the repository root `.github/workflows/`, so this nested file is not executed by the repository as it stands.
- The bundle's own `README.md` (line 120) states: "این نسخه آمادهٔ نگهداری پول واقعی یا عرضهٔ تولیدی نیست." (This version is not ready for holding real money or for production release.)
- `docs/master-review/MASTER-REPOSITORY-REVIEW.md` line 55: "owner should confirm which tree is authoritative" (duplicated code, divergence risk).

**Conclusion:** the repository does not show that anything operational consumes the bundle. Nor does it establish the bundle as superseded or historical.

## 6. Historical or superseded?

- The bundle is not explicitly labelled historical or superseded in any repository document. The version map marks tag `v1.2.0` as "منسوخ‌شده توسط `v1.3.0`" (superseded by `v1.3.0`), but that refers to a tag, not to this directory.
- The word "frozen" does not appear in the bundle's handover in the sense of a frozen snapshot. A handover that describes an audit does not, by itself, establish that the artifact is historical.
- Conclusion: the repository evidence does **not** establish either "historical and superseded" or "intended delivery/installation artifact".

## 7. Owner decision request

**Is this bundle a historical frozen snapshot, or is it still an intended delivery/installation artifact?**

Neither interpretation is applied until the owner answers. Pending the answer:
- the bundle is not edited, rebuilt, re-zipped, re-versioned, or deleted;
- its `NODE_ENV: production` configuration and missing startup gate must not be treated as deployment guidance.
