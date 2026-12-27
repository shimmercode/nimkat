# STAGE 6.3 — NGL backend acceptance

Labels: **implemented** · **automated-test verified** · **runtime verified** · **static inspection** · **owner decision required**

## 1. Routes (static inspection + automated)

All 20 NGL routes are registered in `backend/src/modules/gameleague/engine.js` (lines ~608–628) with explicit middleware. No NGL route exists outside `/api/games` and `/api/admin/games` (grep of `gameleague/*.js`: 20 `app.get/post/put` calls).

- Player routes (15): `...student` middleware (`requireRole('student')`).
- Admin routes (5): `...admin` middleware (`requireRole('admin')`).

The matrix test derives its route list from the live Express router and asserts an exact match (test 1).

## 2. Authorization matrix

File: `backend/tests/stage6-2-ngl-authorization.test.js` (22 tests). Actors are real sessions (OTP login), with the role set in the database.

| Actor | Player routes (15) | Admin routes (5) | Evidence |
|---|---|---|---|
| Student | allowed (business response, not 401/FORBIDDEN) | denied (403 FORBIDDEN) | tests 2–21 |
| Parent | denied (403) | denied (403) | tests 2–21 |
| Teacher, approved | denied (403) | denied (403) | tests 2–21; test 22 |
| Teacher, pending | denied (403) | denied (403) | test 22 |
| Teacher, legacy (no application) | denied (403) | denied (403) | test 22 |
| Admin | denied as player (403) | allowed (business response) | tests 2–21 |
| Unknown role (`unknown-role`) | denied (403) | denied (403) | tests 2–21 |
| Anonymous | denied (401) | denied (401) | tests 2–21 |

Result: **22 / 22 pass** (automated-test verified, `npm test`).

### Correction in this stage: the "editor" category

Stage 6.2 labelled a matrix category `editor`. No editor role exists in the backend (`auth` and `requireRole` define none; `editor` appears only as an unrelated page-builder module that is admin-gated). The category wrote the raw string `'editor'` into `users.role`, so its denials proved only that an undefined role is refused.

Change: renamed to `unknown-role` (3 occurrences in `stage6-2-ngl-authorization.test.js`). The category now honestly tests an unknown role. No editor policy is claimed.

**Owner decision required:** whether an editor role should exist. If it does, it needs its own policy and tests.

## 3. Ownership: no player can read another player's data (new)

File: `backend/tests/stage6-3-ngl-ownership.test.js` (2 tests). Real NGL module wiring (fixture copied from `gameleague.test.js`).
- Test 1: student 2 cannot read, submit, stage, act on, or exit student 1's word session (each refused with status ≥ 400); the refusal body contains no session state; the owner still reads the session afterwards.
- Test 2: `/api/games/history` is scoped to the caller. A completed result owned by student 1 is visible to student 1 and not to student 2.

Mutation (routes changed to read another user's session / history): both tests fail (`STAGE6.3-TEST-REGRESSION.md`).

## 4. All ten games

Game ids (from `games.js`): memory, reaction, puzzle, word, logic, math, maze, pattern, duel, adventure. Catalog exposes 10 games (`gameleague` test 1). Each game's server-side validator and flow:
- math, puzzle, word, logic, maze, reaction, pattern: validator replay (`gameleague` test 6).
- memory: progressive reveal and history-decided result (`gameleague` test 14).
- adventure: staged flow, lives, completion award (`gameleague` test 7).
- duel: queued match, ordered answers, server-decided winner, split awards (`gameleague` test 10).

Status: **automated-test verified** (backend). **Not browser-verified** (see `STAGE6.3-NGL-FRONTEND-E2E.md`).

## 5. Anti-cheat

Preserved. `gameleague` test 3 (too-fast submit rejected and the fraud flag survives the rollback), test 5 (expiry, invalid answers, rate limits). Static inspection: no anti-cheat code was changed in Stages 6.2 or 6.3 (`games.js` and `index.js` hashes unchanged since the Stage 5 reference).

## 6. Reward idempotency, concurrency and ledger

- Idempotent claims: `gameleague` test 8 (identical challenge claims give the same claim; no double reward); `gameleague-reconciliation` test 3 (identical concurrent claims credit once).
- Concurrency: `gameleague-reconciliation` tests 3–5 (concurrent claims with the same key, different keys for one player, and interleaving with payment journals keep the ledger conserved).
- Ledger: `gameleague` test 2 (reward lands in the club ledger exactly once); `gameleague-reconciliation` test 1 (coins credited once, ledger conserved).
- Static inspection: every award and claim insert writes `wallet_rial` as the literal `0` (`engine.js` lines ~216, ~416, ~574). Challenge claims credit points and coins only.

## 7. Real money (walletToman = 0)

- Configuration refuses any non-zero `walletToman`: `validateConfig` → `zeroWalletToman`. `gameleague-reconciliation` test 2 (admin API refuses, nothing persisted).
- Constant gate: `REAL_MONEY_REWARDS_ENABLED = false` (`engine.js` line ~40). The only money journal in NGL (`finance.journal` for season rewards, `engine.js` line ~443) runs only when that constant is true. `gameleague-reconciliation` test 1: a stored cash prize is suppressed (no wallet journal, `wallet_rial` 0), coins still credited once, and the suppression is audited (`game.real-money-suppressed`).
- Mutation: forcing the constant to `true` → `gameleague` test fails (`STAGE6.3-TEST-REGRESSION.md`).
- Invalid stored legacy configuration: `zeroWalletToman` refuses on the write path, and the constant gate blocks payout on the read path regardless of stored values (test 1).
- No alternate reward path: all NGL money-related calls enumerated by grep (static inspection).
- No real financial operation was executed. All money tests use disposable in-memory databases.

## 8. Admin restriction

Admin routes return 401 to anonymous callers and 403 to non-admins (matrix). Runtime verified on a live backend process (dev database, no auth): `GET /api/admin/games` → 401, `PUT /api/admin/games/config` → 401, `GET /api/games` → 401, `GET /api/games/session/x` → 401.

## 9. Not verified

- Browser-level NGL behaviour (see frontend report).
- Live production data: not accessed.
