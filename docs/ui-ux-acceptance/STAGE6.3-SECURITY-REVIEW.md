# STAGE 6.3 — Security and data-exposure review

Labels: **implemented** · **automated-test verified** · **runtime verified** · **static inspection** · **owner decision required** · **open**

Scope: changes from Stages 6.2 and 6.3 (plus the adjacent public surfaces they touch). Unrelated findings are listed separately in section 4 and were not changed.

## 1. Findings introduced or exposed, and their status

| ID | Finding | Severity | Status | Evidence |
|---|---|---|---|---|
| S1 | `GET /api/classes/:id/schedule` exposed occurrences of hidden teachers (approved-account join only) | Medium | **Fixed** (implemented) | `stage6-3-teacher-visibility` test 5; mutation → fail |
| S2 | Quote and booking by class id accepted a hidden teacher's class (demo teacher with approved account) | Medium | **Fixed** | `stage6-3-booking-visibility` tests 1–2; mutation → fail |
| S3 | `hiddenTeacherIds` swallowed every database error (`catch {}`), so a DB fault could expose a hidden teacher | High (in principle) | **Fixed** (narrowed to `no such table`) | `stage6-3-migration-safety` test 6; mutation → fail |
| S4 | Frontend hard-coded demo teacher names, ratings and review counts shown when API data was empty (`ClassesSearch`) | Medium (fabricated public data) | **Fixed** | build, tsc, vitest; static inspection |
| S5 | Frontend demo-name fallbacks on class detail and teacher profile | Low | **Fixed** | static inspection |
| S6 | NGL `/admin/games` nav item shown to any user on an `/admin` path | Low (nav only; backend already denied data) | **Fixed** for the NGL item | `ngl-nav-visibility` test "student who opens an admin URL"; mutation → fail |
| S7 | Homepage server-rendered demo teachers with fabricated ratings; two links to hidden profiles | Medium (public, fabricated) | **Open — owner decision** | runtime verified (`/` HTML contains `سارا محمدی`); see `STAGE6.3-LEGACY-TEACHER-VISIBILITY.md` §2 #13–14 |
| S8 | Unlinked legacy teacher profiles remain public | Medium (policy) | **Open — owner decision** | `STAGE6.3-LEGACY-TEACHER-VISIBILITY.md` §4 |
| S9 | Signed-out sidebar shows a demo identity on the teacher path | Low | **Open** (Main-owned file; not changed) | static inspection (`PanelLayout.jsx` line ~164) |
| S10 | Public class detail returns the raw class row (`location`, `platform`, `desc`). Seed values are generic; no meeting URL found in seed data | Info | **Open — check real data** | static inspection (`server.js` class detail spreads `c`); no URL in `db.js` seed |
| S11 | Public teacher detail embeds raw `reviews` and `questions` rows (Stage 5 surface) | Info | **Open — review** (not changed) | static inspection (`server.js` teacher detail) |
| S12 | Placeholder accounts denied only when `NODE_ENV=production`. Development deployments that are internet-reachable would still accept the placeholder mobiles | Medium if misdeployed | **Owner action** (deployment must set production) | `auth/index.js` lines 56, 66, 90, 158; runtime verified in production mode |
| S13 | An "editor" role was presented in the authorization matrix though no such role exists | Process | **Fixed** (renamed `unknown-role`) | `stage6-2-ngl-authorization.test.js`; `STAGE6.3-NGL-BACKEND-ACCEPTANCE.md` |

## 2. Checklist from the directive

| Area | Result | Evidence |
|---|---|---|
| Authentication bypass | None found. Placeholder refusal at OTP request/verify, session, `/auth/me` (production) | `stage6-bootstrap`; runtime verified on production copy |
| Authorization gaps (NGL) | None found. All 20 routes gated; ownership tests added | `stage6-2-ngl-authorization` (22); `stage6-3-ngl-ownership` (2) |
| Public PII exposure | No contact fields in the teacher card (`teacherCard`: id, name, subject, level, rating, counts, price, badges). Review `author` is the displayed name | static inspection (`server.js` line ~52) |
| Unapproved teacher visibility | Pending and rejected: hidden on every surface and refused for quote/booking. Unlinked: owner decision (S8) | `stage6-3-teacher-visibility`; `stage6-3-booking-visibility` |
| Placeholder account access | Refused in production (S12) | `stage6-bootstrap`; runtime verified |
| Demo data leakage | Fixed on API and frontend fallbacks (S1, S2, S4, S5). Homepage open (S7) | §1 |
| Reward duplication | Idempotent claims and concurrent claims tested | `gameleague` test 8; `gameleague-reconciliation` tests 3–4 |
| Wallet credit bypass | Season money journal behind a constant `false`; config refuses non-zero; `wallet_rial` literal `0` on all award and claim inserts | `gameleague-reconciliation` tests 1–2; mutation → fail; static inspection |
| Cross-user data access (NGL) | Session read/act refused to other users; history scoped | `stage6-3-ngl-ownership` tests 1–2; mutation → fail |
| Missing ownership checks | NGL sessions, duels and history use `req.user.id`. Checked by static inspection and the ownership tests | `engine.js` lines ~608–622 |
| Unsafe error responses | Global handler returns a generic message for every 5xx; only 4xx messages are echoed | static inspection (`server.js` lines 248–252). Runtime: 401s on NGL routes return no internals |
| Embedded objects and nested responses | `/api/classes` embeds `teacherCard` (safe fields only); `/api/classes/:id` and `/api/teachers/:id` checked (S10, S11) | static inspection |
| Bootstrap secret | Not on argv, environment, process listing, echo, or audit rows; `--token` rejected; no HTTP route | `stage6-2-bootstrap-tty` (4, pty); `stage6-bootstrap` (202, 239, 217); runtime: `POST /api/admin/bootstrap` → 404 |
| Application logs | **Not inspected** (no log files written by the test runs; not checked) | — |

## 3. Notes on the Stage 6.2 claims

- Application logs were not inspected in this stage, and no claim about them is made.
- Stage 6.2 reported demo teachers hidden from "all public surfaces". This was not accurate before this stage (S1, S2, S4, S5, S7). Corrected in `STAGE6.3-LEGACY-TEACHER-VISIBILITY.md` §6.

## 4. Unrelated findings (recorded, not changed)

- Admin menu items other than `/admin/games` (Main-owned `PanelLayout.jsx`) are shown to any user who opens an `/admin` path. Backend authorization still applies. Owner decision whether to filter all admin items by role.
- Community chat, support, and the Stage 5 club and loyalty surfaces were not reviewed in this stage.
- Stage 5 `/api/teachers/:id` embeds `reviews` and `questions` rows without a column whitelist (S11).
