# Stage 6.6 — Owner Decision F2: Release Bundle

**Status: OWNER DECISION REQUIRED. No F2 change is authorized until the owner answers.**

Read-only record. The bundle was not edited, regenerated, deleted, renamed, or replaced. Re-verified in this turn.

## Decision requested

**Should `releases/nimkat-final-release/` be treated as a historical frozen snapshot, or is it still an intended delivery/installation artifact?**

Repository evidence does not decide this. The bundle is not classified as historical or superseded here.

## Identification

- Path: `releases/nimkat-final-release/` (tracked; no diff against HEAD).
- Files: 324. Reference manifest: `evidence-stage6.6-followup/sha256-release-bundle-followup.txt`; re-checked this turn, identical.
- Internal checksums: `SHA256SUMS` in the bundle, **323 of 323 OK** (re-run this turn).
- Package versions inside the bundle: `backend/package.json` 1.0.0; `frontend/package.json` 0.1.0. The bundle text does not state "v1.10.0".
- Handover (`FINAL_HANDOVER.md`): describes a reproducibility audit whose sections report internal checks passing and Docker/nginx as BLOCKED.

## Evidence for "intended delivery artifact" (1:1 sync claim)

- `docs/release/FINAL-REPOSITORY-AND-VERSION-MAP.md` line 10: "بستهٔ تحویل همگام‌شده … (کپی ۱:۱ و همگام با ریشهٔ مخزن همراه با `SHA256SUMS`)" — synchronised delivery package; 1:1 copy, synchronised with the repository root, with `SHA256SUMS`.
- Same file, line 32: "بستهٔ تحویل مستقل داخل مخزن که اکنون ۱:۱ با … همگام‌سازی شده" — an independent delivery package in the repository, now 1:1.
- `docs/release/FINAL-RECOVERY-AUDIT.md` line 7 and `docs/technical/validation/product-recovery-20261025/FINAL-RECOVERY-REPORT.md` line 16 repeat the 1:1 claim.

## Evidence contradicting the 1:1 claim

`diff -rq releases/nimkat-final-release/backend/src backend/src` (re-run this turn): **16 entries differ**.

Files that differ (12):
1. `backend/src/db.js`
2. `backend/src/modules/auth/index.js`
3. `backend/src/modules/commerce/earnings.js`
4. `backend/src/modules/commerce/friendly.js`
5. `backend/src/modules/education/availability.js`
6. `backend/src/modules/education/materials.js`
7. `backend/src/modules/education/reviews.js`
8. `backend/src/modules/panel/index.js`
9. `backend/src/modules/payments/index.js`
10. `backend/src/modules/scheduling/index.js`
11. `backend/src/modules/scheduling/onboarding.js`
12. `backend/src/server.js`

Present only in the root (4):
13. `backend/src/legacy-data-migration.js`
14. `backend/src/modules/auth/default-accounts.js`
15. `backend/src/modules/gameleague/`
16. `backend/src/runtime-env.js`

Other contradictions:
- The version map says `SHA256SUMS` lists **291** files. The file has **323** lines. The map is stale.
- Within the bundle, `SHA256SUMS` matches the bundle's own files. That shows internal consistency only, not sync with the root.

## Startup gate: absent (verified this turn)

- `releases/nimkat-final-release/backend/src/runtime-env.js` does not exist.
- `grep -c assertRuntimeEnv releases/nimkat-final-release/backend/src/server.js` → 0.
- The root `backend/src/server.js` calls `assertRuntimeEnv` before `./db`.

## Repository evidence on operational use

- No root workflow, script, `run-local.*`, `docker-compose.yml`, or Dockerfile references `nimkat-final-release` (re-checked this turn: 0 matches).
- The only release workflow, `.github/workflows/attach-nimkat-release-assets.yml`, is manual (`workflow_dispatch`). It checks out `dist/nimkat-release-145a3cc.zip` from ref `arena/a0252607-nimkat` and verifies a hard-coded checksum. It does not use the bundle directory. `dist/` does not exist in this checkout.
- The bundle contains a nested `.github/workflows/ci.yml`. GitHub runs workflows only from the root `.github/workflows/`, so the nested file is not run.
- `docs/master-review/MASTER-REPOSITORY-REVIEW.md` line 55: "owner should confirm which tree is authoritative" (duplicated code; divergence risk).

**Finding:** repository evidence does not establish current operational use.

## Repository evidence on historical or superseded status

- The bundle is not described as historical or superseded in any repository document.
- The version map labels the tag `v1.2.0` as superseded by `v1.3.0`. That refers to a tag, not this directory.
- The bundle README (line 120) states: "این نسخه آمادهٔ نگهداری پول واقعی یا عرضهٔ تولیدی نیست" — this version is not ready for holding real money or for production release.

**Finding:** repository evidence does not establish that the bundle is historical and superseded.

## Options for the owner

- **A. Historical frozen snapshot.** Recorded as historical. No further action on the bundle. Its 1:1 claims in the version map and recovery documents would be retired by a later, owner-approved documentation stage. Its `NODE_ENV: production` text would not be treated as deployment guidance.
- **B. Intended delivery/installation artifact.** It must be re-synchronised with the root by a later, owner-approved stage, since it differs in 16 entries and lacks the startup gate. It is not deployable as is (README line 120).

Neither option is applied until the owner answers.

## Status

F2: **OWNER DECISION REQUIRED.** No F2 changes are made or planned until the owner chooses A or B.
