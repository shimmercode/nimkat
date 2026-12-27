# STAGE 6.4 — NGL Integration: Technical Plan (NOT MERGED)

Status: **PLAN ONLY. No merge, cherry-pick, copy, or branch change was made.** Owner approval is required before any integration step.

## Sources (verified in Stage 5)
- Remote branch `arena/a0252607-nimkat` (head `6612d3ac`) and tag `v1.10.0` (`b24ef677`).
- Release zip `dist/nimkat-release-145a3cc.zip`, SHA-256 `c6099046051b2d8aafed40b7dea55c25988c8edb73989c2a6b598d6ffc3df6ac` (matches pinned value); 100 NGL entries.
- NGL backend tests: 14/14 pass in isolation (extracted copy in `/tmp`).

## Measured differences (`git diff 4901124 refs/stage5/heads/arena/a0252607-nimkat`)
| Measure | Value | Meaning |
|---|---|---|
| Files differing from `main` | 712 | The NGL line is a different lineage. A branch-level merge would revert Stages 2–6 work (UI, Chat, Club, security). **Do not merge the branch.** |
| NGL-specific files added (`gameleague`, `game-league`, league views, styles, tests) | 136 | Candidate set for selective integration. |
| Backend source changes | 39 files, +5299 / −86 | Must be reviewed file by file. |
| Backend files with **deletions** | auth/index.js (7), auth/security.js (3), chat/index.js (7), chat/moderation.js (3), classroom (2), club (1), content/schema (1), education/materials.js (2), panel (2), payments/index.js (17), payments/refunds.js (1), providers.js (24), scheduling index/lifecycle/onboarding (4), server.js (12) | Deletions can remove Stage 2–6 security fixes. Each deletion needs review before any copy. |

## Security regressions the NGL line would reintroduce (verified in diff)
`backend/src/server.js` on the NGL line removes:
- `TRUST_PROXY` configuration (`app.set('trust proxy', …)`), which affects per-IP rate limits behind a proxy.
- The 404 JSON handler (`app.use((req,res) => …)`).
- The sanitized 500 response: the current code hides internal messages for status ≥500. The NGL line sends `err.message` for all statuses, and logs `API error` only in the old version.
- Public classes and teacher-profile filters, and the `listen(PORT,'0.0.0.0')` startup line.
These must be preserved. The NGL line's `server.js` must not be copied over. Only the NGL registration line (`require('./modules/gameleague').gameLeagueModule(app,{db,auth,requireRole,settings,finance,events,club})`) and any NGL-owned routes should be added by hand.

Also: the NGL line's `auth/bootstrap.js` (session-token bootstrap, 74 lines) is a **different** admin-bootstrap design from Stage 6.1 (`scripts/bootstrap-admin.js`). Only one design may ship. Owner must choose.

## NGL and money: what it touches
- Engine comment: "loyalty ledger (points/coins) and payments journal (real wallet) — no new currency."
- Rewards and entry fees use `coins` and `points` (loyalty ledger). Season rewards carry `walletToman: 0` in defaults.
- Tables created by NGL (`game_config`, `game_sessions`, `game_results`, `game_awards`, `game_seasons`, `game_claims`, `game_duels`, `game_duel_answers`, `game_duel_queue`, `game_fraud_flags`) are additive (`CREATE TABLE IF NOT EXISTS`). Current `db.js` diff from the NGL line is +40 lines and no deletions.
- **Required before integration:** prove that no NGL path credits `wallet_entries`/`ledger_entries` or changes real balances, that `walletToman` cannot be non-zero from client input, and that the loyalty ledger uses the same server-authoritative writers as Club. Not yet verified.

## Proposed integration steps (each needs approval)
1. **Freeze inputs:** record the exact NGL file list (136 added files) and SHA-256 of each, from `v1.10.0`.
2. **Copy only NGL-owned paths** (backend `modules/gameleague/*`, `tests/gameleague.test.js`, `docs/game-league/*`, NGL frontend routes and views) with `git show <ref>:<path>` into the working tree. No branch switch, no `git checkout <ref> -- .`, no merge.
3. **Hand-merge** the NGL registration into `server.js` and the NGL table creation into `db.js` (additive). Do not take NGL's versions of shared files.
4. **Re-run the security assertions** for TRUST_PROXY, 404 handler, 500 sanitization, and the Stage 5/6 test files. Add tests if any is missing.
5. **NGL tests:** `gameleague.test.js` (14), plus new integration tests for: server-authoritative scoring (client score ignored), coin/point limits, no wallet credit, duel fairness, fraud flags, claim idempotency, and access by role. Each must have a negative case.
6. **Behaviour comparison:** run the NGL-08 scenario set against the integrated code. Record differences. Browser checks remain BLOCKED (no browser).
7. **Review and approval** of the diff before any commit.

## Gate status
| Condition | Status |
|---|---|
| NGL backend present in the working branch | **No** (not copied) |
| Security regressions avoided | Plan defined; **not executed** |
| NGL server-authoritative, no wallet credit verified | **Not verified** |
| Owner approval for integration | **Pending** |

Stage 6 gate condition "NGL integrated with security fixes preserved" is **NOT MET**.

## Decisions required from owner
1. Approve selective integration (steps 1–7) or choose N/A for NGL.
2. Choose the admin-bootstrap design (Stage 6.1 CLI, or NGL-line session token), and whether bootstrap should also close when SMS is configured.
3. Approve review of the 136 NGL-specific files and their checksums before copy.
