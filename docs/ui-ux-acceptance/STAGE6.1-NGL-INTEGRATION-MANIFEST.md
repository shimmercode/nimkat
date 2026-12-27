# STAGE 6.1 — NGL Integration Manifest (written BEFORE any NGL file was copied)

Source: `refs/stage5/heads/arena/a0252607-nimkat` (remote head `6612d3ac`, tag `v1.10.0` `b24ef677`).
Base for comparison: `4901124` (main). Working branch: `arena/6dad5e75-nimkat` (uncommitted working tree on top of `4901124`).

Method: `git diff --name-status 4901124 <ref>` (712 entries: 539 added, 167 modified, 6 deleted). No merge, no cherry-pick, no checkout of the ref.

## 1. NGL-owned files (added on the NGL line; not present on main)

### Backend (integrated in this stage)
| File | Lines (ref) | Role |
|---|---|---|
| `backend/src/modules/gameleague/engine.js` | 628 | Scoring, sessions, anti-cheat, rewards, seasons, duels, admin config/stats |
| `backend/src/modules/gameleague/games.js` | 321 | Ten game definitions, generators, server-side validators, client views |
| `backend/src/modules/gameleague/index.js` | 3 | Module entry (`gameLeagueModule`) |
| `backend/tests/gameleague.test.js` | 638 | NGL test suite (14 tests on the NGL line) |

### Frontend (NOT integrated in this stage — see §7)
`frontend/src/views/league/*` (9 views + play/*), `frontend/src/views/GameLeagueAdmin.jsx`, `frontend/src/app/(game)/league/**` (7 route files + layout), `frontend/src/app/(admin)/admin/games/page.tsx`, `frontend/src/styles/league.css`.

### Documentation and evidence (NOT copied; reference only)
`docs/game-league/*` (charter, NGL-03…NGL-08 reports, audit script, run log, 100+ screenshots). Screenshots are not product code and are excluded from Git per repository policy.

## 2. Shared files (exist on both lines; differ)
| File | Main (working tree) | NGL line | Decision |
|---|---|---|---|
| `backend/src/server.js` | 58 lines modified in working tree (Stage 2–5 course-request routes, TRUST_PROXY, 404, sanitized 500) | registration line 66 | **Hand-add ONE registration line** after the `club` module (line ~31). Do not take NGL's file. |
| `backend/src/db.js` | Stage 6.1 seed policy | NGL tables are created inside `engine.js` (`CREATE TABLE IF NOT EXISTS`) | **No change to db.js.** |
| `backend/src/modules/club/engine.js` | main | exports `period, dateKey, fail` (NGL imports these) | Unchanged; verified on main. |
| `backend/src/modules/club/index.js` | main | NGL line differs (−8 lines on NGL) | **Do not take NGL's version.** main returns the engine (`account`, `post`, `ingest`) which NGL needs. |
| `backend/src/modules/payments/index.js` | main (journal, escrow, sandbox guards) | NGL line differs (+158 on main) | **Do not take NGL's version.** main exports `journal`, which NGL needs. |
| `backend/src/modules/settings/providers.js` | main (SMS hardening) | NGL differs | **Do not take.** NGL uses only `settings.audit`. |
| `backend/src/modules/auth/*` | main (Stage 5/6 security) | NGL differs | **Do not take.** |
| `backend/tests/gameleague.test.js` | — | NGL-owned | Copied; imports checked against main modules. |
| `frontend/src/layouts/PanelLayout.jsx` | 14 lines modified in working tree | NGL adds league navigation | **CONFLICT — not integrated.** See §7. |
| `frontend/src/app/layout.tsx` | 1 line modified in working tree | NGL differs | **CONFLICT — not integrated.** |

## 3. Required dependencies (verified on main)
| NGL uses | Provided by main | Verified |
|---|---|---|
| `require('../club/engine')` → `period, dateKey, fail` | `backend/src/modules/club/engine.js:166` | yes |
| `club.account(uid)`, `club.post(...)`, `club.ingest(...)` | `clubModule` returns `e` (club engine), `backend/src/modules/club/engine.js:161` | yes |
| `finance.journal(reference, kind, lines)` | `paymentModule` returns `journal` (`payments/index.js:191`) | yes |
| `events.emit(userIds, type, payload)` | `realtimeModule` returns `{emit}` (`realtime/index.js:24`) | yes |
| `settings.audit(actor, action, subject, meta)` | `settings/store.js` audit function | yes (used by NGL as `settings.audit`) |
| `auth`, `requireRole`, `safe` | `server.js` / `auth/index.js` | yes |
| Test imports `settings/store`, `payments`, `club`, `club/engine` | all present on main | yes |

## 4. Database tables created by NGL (all `CREATE TABLE IF NOT EXISTS`, additive)
`game_config`, `game_sessions`, `game_results`, `game_awards`, `game_seasons`, `game_claims`, `game_duels`, `game_duel_answers`, `game_duel_queue`, `game_fraud_flags`.
Migration: none needed. Creation runs when the module loads. No existing table is altered or dropped.
Ledger tables touched through club/finance APIs only: `loyalty_ledger`, `loyalty_awards` (via `club.post`/`club.ingest`), `ledger_journals`, `ledger_entries` (via `finance.journal`, season wallet reward only).

## 5. API registration points
- `server.js` (one line): `require('./modules/gameleague').gameLeagueModule(app,{db,auth,requireRole,settings,finance,events,club});` placed after the `club` assignment.
- Routes added (20: 15 player under `auth`, 5 admin under `admin`; counted by grep of `engine.js` lines 603–623, corrected from an earlier count of 21): `GET /api/games`, `GET /api/games/history`, `GET /api/games/season`, `GET /api/games/challenges`, `GET /api/games/session/:sid`, `GET /api/games/duels/:id`, `POST /api/games/:gameId/start`, `POST /api/games/session/:sid/{action,stage,submit,exit}`, `POST /api/games/challenges/:id/claim`, `POST /api/games/season/reward/claim`, `POST /api/games/duels/queue`, `POST /api/games/duels/:id/answer`, `GET /api/admin/games`, `GET /api/admin/games/{awards,seasons,suspects}`, `PUT /api/admin/games/config`.
- No route path collides with a Main route (checked against `grep` of `app.(get|post|put|delete)('/api/games` and `/api/admin/games` on main: none).

## 6. Authentication and authorization
| Routes | Gate (NGL) | Decision |
|---|---|---|
| Admin routes (4 GET, 1 PUT) | `...admin` | Kept. |
| Player routes (15) | `auth` only (any role) | **Owner decision required.** Kept as NGL design in this stage. Parents/teachers/admins can currently play and accrue points/coins. Recommendation: restrict to `student`. |

## 7. Wallet, ledger, points, and reward integration points
| Operation | Path | Safety (verified in NGL source) |
|---|---|---|
| Points and coins from a game | `club.post(uid, ...)` and `club.ingest(...)` (club engine ledger, append-only triggers on `loyalty_ledger`) | Server-authoritative. Client never supplies coins or points. |
| Entry fee (coins, default disabled, 10 when enabled) | `club.post(uid, 'game-entry:…', −coins)` | Coins only; not real money. Balance checked by `club.post`. |
| Challenge rewards | `club.post(...)` inside idempotent claim | Idempotent by `idempotencyKey`; claim runs in one DB transaction. |
| Season rewards (coins) | `club.post(...)` | Coins only. |
| **Season rewards (real wallet, `walletToman`)** | `finance.journal('game:season:<key>:<uid>', 'game_reward', [platform:game-expense → user:<uid>])` inside `claimSeasonReward` (wrapped in `db.transaction`) | **Real money path.** Default is `walletToman: 0` for all ranks. Admin config may set up to 100,000,000 toman per rank. **Owner decision required** before any non-zero value is used. |
| Duel rewards | `club.post` / `club.ingest` | Coins/points only. |

## 8. Anti-cheat and reward logic (NGL)
Server-side generation and validation (`games.js` `GENERATE`, `VALIDATE`, `ADVENTURE_VALIDATE`), per-session stage tokens, minimum-duration checks, duplicate-submit guards, fraud flags (`game_fraud_flags`), suspects view for admins, and a cap per period (`cap` tests in NGL-08). Client view strips answers (`clientView`). These are kept unchanged.

## 9. Main changes that MUST be preserved (not overwritten)
- `server.js`: `TRUST_PROXY` setting; 404 JSON handler; sanitized 500 responses; course-request validation and admin review routes; registration of Stage 5/6 modules.
- `auth/index.js` and `auth/security.js`: OTP and session hardening, production deny-list (Stage 6.1), teacher approval gate (Stage 6.2).
- `auth/bootstrap` CLI (`scripts/bootstrap-admin.js`) — not on the NGL line; this stage's CLI is kept.
- `db.js`: Stage 6.1 seed policy (fixtures only in development/test).
- `payments/index.js`, `payments/refunds.js`: ledger isolation, escrow, sandbox guards, refund controls.
- `settings/providers.js`, `settings/store.js`: SMS and secret handling.
- `club/index.js`, `club/engine.js`: loyalty ledger append-only triggers.
- Rate limiting, CSP and security headers (in `server.js` and frontend `next.config.ts`).

## 10. Stop conditions evaluated
| Condition | Result |
|---|---|
| Would integration overwrite unrelated Main work? | **Not for the backend** (new directory + one added line in `server.js`). **Yes for the frontend** (`PanelLayout.jsx`, `layout.tsx` have uncommitted changes that NGL also changes). Frontend is therefore NOT integrated. |
| Migration risk to existing data | None: additive `CREATE TABLE IF NOT EXISTS` only. |
| Bootstrap security | Not affected (NGL's bootstrap file is NOT taken). |

## 11. Planned file list for this stage (backend only)
New: `backend/src/modules/gameleague/{engine,games,index}.js`, `backend/tests/gameleague.test.js`.
Modified: `backend/src/server.js` (one registration line only).
