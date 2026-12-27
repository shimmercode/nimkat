# Stage 6.1 — NGL Integration Results

Scope: selective backend port of the Nimkat Game League (NGL) into the current working tree, per `STAGE6.1-NGL-INTEGRATION-MANIFEST.md`. No branch merge, no cherry-pick, no copy of old `server.js` or `db.js`.

## What was integrated

| File | Origin | SHA-256 verified against ref |
|---|---|---|
| `backend/src/modules/gameleague/engine.js` | `refs/stage5/heads/arena/a0252607-nimkat` | yes |
| `backend/src/modules/gameleague/games.js` | same | yes |
| `backend/src/modules/gameleague/index.js` | same | yes |
| `backend/tests/gameleague.test.js` | same | yes |
| `backend/src/server.js` | one line added: `require('./modules/gameleague').gameLeagueModule(app, { db, auth, requireRole, settings, finance, events, club });` | n/a (Main file, one line) |

- `backend/src/modules/auth/bootstrap.js` from NGL was **not** adopted (owner decision 2).
- `db.js` was **not** changed. The NGL module creates its own tables (`game_awards`, `game_claims`, `game_config`, `game_duel_answers`, `game_duel_queue`, `game_duels`, `game_fraud_flags`, `game_results`, `game_seasons`, `game_sessions`).
- Ten games are present: adventure, duel, logic, math, maze, memory, pattern, puzzle, reaction, word. Validation is server-side (`VALIDATE`, `ADVENTURE_VALIDATE`, generators in `games.js`).
- Routes: 20. Fifteen player routes under `auth`; five admin routes under `admin` (4 GET, 1 PUT).

## Not integrated (conflicts; stopped and documented)

- NGL frontend: `frontend/src/views/league/`, `frontend/src/app/(game)/`, `frontend/src/views/GameLeagueAdmin.jsx`, `frontend/src/styles/league.css`, and `docs/game-league/` are **not** in the working tree.
- Reason: `frontend/src/layouts/PanelLayout.jsx` (NGL adds league navigation) and `frontend/src/app/layout.tsx` both have Main working-tree changes that NGL would overwrite. Per the stop condition, these were not touched.
- Effect: NGL is backend-only. Players cannot reach it from the UI yet. The Stage 6 gate requires the frontend to be integrated, so the gate is still not met.

## Security preservation

- `server.js` Main hunks preserved: `TRUST_PROXY` present; 404 handler present; sanitized 500 response present (`خطای داخلی سرور`); the registration line is the only NGL change.
- Rate limiting: lives in `auth/index.js` and was not changed by NGL.
- CSP and headers: no global CSP exists in the backend. The only CSP header is on file downloads in `education/materials.js` (Main, unchanged). This was static inspection; no change made.
- Wallet, reward, and points: NGL claims run inside `db.transaction`. Money moves through `finance.journal`. Reconciliation and concurrency tests (below) confirm credit-once behavior.

## Tests

| Suite | Result | Level |
|---|---|---|
| `tests/gameleague.test.js` (NGL, 14 tests) | 14/14 pass | Automated |
| `tests/gameleague-reconciliation.test.js` (new, 4 tests): wallet prize balanced and credited once; identical concurrent claims credit once; different-key concurrent claims produce one prize; reward claims interleaved with payment journals keep the ledger conserved | 4/4 pass | Automated, concurrent |
| Full backend `npm test` | 204/204 pass | Automated |
| Frontend TypeScript and tests | not run: frontend unchanged in this stage | n/a |

Note: the NGL claim function was checked and is inside `db.transaction`. This was not a race and is not counted as one.

## Owner decisions required before any real-money use

1. **Player routes are open to any signed-in role** (`auth` only). Parents, teachers, and admins can play and accrue points and coins. Recommendation: restrict to `student`. Kept as NGL design in this stage.
2. **Season `walletToman` defaults to 0.** Before enabling any non-zero value, the owner must approve the real-money path: `finance.journal` inside `claimSeasonReward`.
3. **Entry fee is off by default** (`entryFee.enabled: false`, `coins: 10`).
4. **Admin routes** are gated by `admin`. Their exact behavior was not exercised by a browser.

## Limitations

- Per-game coverage is the 14 NGL tests; each of the ten games was not separately verified in this stage.
- No browser or UI test: the frontend is not integrated.

## Status

- Implemented: NGL backend, one registration line. Automated-test verified: yes. Runtime verified: the server loads with NGL, and the module's routes respond in the full suite. UI: not integrated (blocked by conflict).
- Owner action required: frontend conflict resolution, role restriction, and real-money approval.
