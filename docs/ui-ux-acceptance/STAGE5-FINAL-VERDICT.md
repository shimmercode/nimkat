# STAGE 5 — Final Verdict

## Overall verdict: **BLOCKED**

Stage 5 does not accept the internal dashboard. Stop after handoff: no commit, push, release, deployment, Render, or production change was made. Owner approval is required before any publication or deployment.

## Blockers (must be resolved before acceptance)
| # | Blocker | Status | Owner action |
|---|---|---|---|
| B1 | **Browser acceptance unavailable.** No Chromium or authorized browser on the sandbox. Playwright is installed as an npm package, but its browser binary is absent, and the download host is not on the allowlist. | BLOCKED | Provide an authorized browser runtime, or approve a different verification path. |
| B2 | **NGL source-integrity.** NGL exists only on remote refs `arena/a0252607-nimkat` (head `6612d3ac`) and tag `v1.10.0` (`b24ef677`), on a lineage not reachable from `main` (`4901124c`). Release zip checksum matches (`c6099046…df6ac`). The release workflow on `main` depends on it. | BLOCKED | Decide cherry-pick/merge (unrelated-history handling) or N/A by owner decision. |
| B3 | **Predictable admin account.** `backend/src/db.js` creates an admin user with mobile `09120000000` on every startup. On a disposable database, OTP login for that number returns `role: admin`. | BLOCKED (production risk) | Owner-approved read-only production audit, then decide disable/rotate and bootstrap replacement. Not changed here. |
| B4 | **Existing self-selected teacher accounts** keep teacher capabilities (routes gate on role only). | PRODUCT DECISION REQUIRED | Choose audit-then-demote or require approval per route. |
| B5 | `/teacher` FAIL: teacher UI does not display course-request decisions; no admin UI for the queue. | NOT IMPLEMENTED (UI) | Approve frontend wiring. |

## Item-by-item (Stage 5 scope)
| Item | Verdict | Evidence |
|---|---|---|
| 1. Source / NGL provenance | **BLOCKED** (source-integrity). Not N/A. | STAGE5-SOURCE-PROVENANCE.md |
| 2. Self-registration / role escalation | **VERIFIED FIXED (backend)**: OTP body role ignored; teacher only via approval; applicant route; adversarial tests 14/14. Open: B4 and nav entry (PRODUCT DECISION). | STAGE5-SECURITY-DECISIONS.md |
| 3. Nimchat contract | **Mixed**: implemented and tested for like, report/moderation, admin groups, read, idempotency, membership, materials download. MISSING BACKEND: group materials, chat attachments. PRODUCT DECISION: parent chat scope, attachment model. No browser evidence. | STAGE5-NIMCHAT-ACCEPTANCE.md |
| 4. Teacher course-request workflow | **IMPLEMENTED BUT NOT VERIFIED (UI)**; backend **VERIFIED (5/5 tests)**. Teacher decision display and admin UI NOT IMPLEMENTED. | STAGE5-TEACHER-WORKFLOW.md |
| 5. Login claims and seed data | Login statistics **VERIFIED FIXED** (removed; no source). Public home stats remain — PRODUCT DECISION (out of scope). Seed exposure **BLOCKED** (B3). | STAGE5-SEED-DATA-AUDIT.md |
| 6. Teacher review reply | **NOT IMPLEMENTED** — proposal documented; legacy route not functional for public reviews. | STAGE5-API-CONTRACT-RESULTS.md |
| 7. Route contract (43 routes) | **0 routes PASS.** 28 FUNCTIONAL-BACKEND, 14 PATH-ONLY, 1 FAIL, all browser BLOCKED. | evidence/stage4-route-status.md |
| 8. Regression and environment | **VERIFIED** for backend and frontend tests (below). Lockfiles unchanged. | this document |
| 9. Browser acceptance | **BLOCKED** (B1). Static inspection and build are not browser evidence. | — |
| 10. Handoff documents | Written (this set). Earlier history retained; no deletions. | docs/ui-ux-acceptance/ |

## Test evidence (exact)
| Command | Result |
|---|---|
| `cd backend && npm test` (= `node --test tests/*.test.js`) | **148 / 148 pass**, 0 fail, 0 cancelled |
| - of which baseline (Stage 3 and earlier) | 118 |
| - of which `tests/stage4-contracts.test.js` | 11 |
| - of which `tests/stage5-security.test.js` (new) | 9 |
| - of which `tests/stage5-approval.test.js` (new) | 5 |
| - of which `tests/stage5-course-requests.test.js` (new) | 5 |
| `cd frontend && npx tsc --noEmit` | exit 0 |
| `cd frontend && npx vitest run` | **24 / 24 pass** (6 files) |
| `cd frontend && npm run build` | exit 0; route `/panel/teacher-application` listed |
| `node --test tests/gameleague.test.js` (extracted NGL backend, outside repo) | 14 / 14 pass |
| Route scan `evidence/route-contract-scan.py` | 43 routes, 0 unmatched |

Network: `npm ci` for backend initially failed on Node header download (ECONNRESET). Succeeded with `npm_config_nodedir=/usr/local` (infrastructure, not code). Frontend `npm ci` succeeded. Both lockfiles unchanged afterwards.

## Changed files (this Stage 5 pass)
Source:
- `backend/src/modules/auth/index.js` — OTP ignores body role; new users are students.
- `backend/src/modules/scheduling/index.js` — approval promotes student → teacher only, audited.
- `backend/src/modules/scheduling/onboarding.js` — applicant (student) access to owner-scoped onboarding routes.
- `backend/src/db.js` — additive, idempotent migration: `course_requests.reviewed_by`, `reviewed_at`, `review_note`.
- `backend/src/server.js` — teacher course-request list; admin course-request list, inspect, review (guarded transition, audited).
- `frontend/src/app/(student)/panel/teacher-application/page.tsx` — new applicant route.
- `frontend/src/views/Login.jsx` — hardcoded statistics replaced with neutral, code-verifiable statements.
Tests (new): `backend/tests/stage5-security.test.js`, `backend/tests/stage5-approval.test.js`, `backend/tests/stage5-course-requests.test.js`.
Evidence and docs: `docs/ui-ux-acceptance/evidence/route-contract-scan.json` (regenerated, 43 routes), `evidence/stage4-route-status.md` (revised), and the seven `STAGE5-*.md` files.

Earlier Stage 4 changes are preserved.

## Migration details
- `course_requests`: three nullable columns added (`reviewed_by INTEGER`, `reviewed_at TEXT`, `review_note TEXT`). Each added only if absent. No backfill. Existing rows unchanged.
- No other schema change. No user, financial, or ledger data changed.

## Lockfiles, artifacts, and cleanliness
- `backend/package-lock.json`, `frontend/package-lock.json`: unchanged (verified).
- `backend/data/`: absent (verified after each check; created once by a diagnostic and removed).
- `frontend/.next/` and `tsconfig.tsbuildinfo`: generated by build/tsc, removed.
- Temporary directories for NGL extraction and disposable DBs are outside the repo (`/tmp`) or removed.
- Pre-change documentation hashes (18 files): all unchanged.
- `git status`: 40 entries (31 baseline plus the Stage 5 changes listed above).

## Git
No commit, push, merge, cherry-pick, or branch change. Stage 5 refs under `refs/stage5/*` are retained (not branches).

## What the owner must decide
1. NGL: approve cherry-pick/merge of the NGL line, or mark N/A.
2. Admin placeholder `09120000000` and fixed-number seeds: authorize a read-only production audit and the bootstrap change.
3. Existing self-selected teacher accounts: audit-then-demote, or require approval per route.
4. Authorize B1: browser runtime for acceptance.
5. Authorize frontend wiring for the course-request decision and admin queue.
6. Teacher review reply proposal (STAGE5-API-CONTRACT-RESULTS.md).
7. Public home page statistics (out of scope; remove or source).
8. Whether applicants get a navigation entry to `/panel/teacher-application`.

Waiting for explicit owner approval before any publication or deployment.
