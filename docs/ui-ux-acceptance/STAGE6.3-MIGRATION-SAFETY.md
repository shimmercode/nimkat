# STAGE 6.3 — Migration safety

Labels: **implemented** · **automated-test verified** · **runtime verified** · **static inspection** · **blocked** · **owner action required**

All checks used disposable databases. **No production database was opened or changed.**

## Criteria

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Migration runs only after the required schema exists | automated-test verified | `legacy-data-migration.js` `ensureTables` creates its own tables first; it runs at the end of `db.js` boot. Minimal-schema test: `stage6-3-migration-safety` test 7 (fresh DB with only `teachers`, `coupons`, `users`) |
| 2 | Repeatable and idempotent | automated-test verified | `stage6-3-migration-safety` test 5 (second run returns empty change lists); `stage6-2-legacy-migration` test 1 (second real process: controls, flags, `applied_at`, coupons and counts unchanged) |
| 3 | Fresh development DB behaves correctly | automated-test verified | `stage6-2-legacy-migration` test 3; runtime verified (dev boot: MEHR05 control present, flags 1–7 present) |
| 4 | Fresh production DB has no demo fixtures | automated-test verified | `stage6-bootstrap` "fresh production database creates no fixed-number admin account"; MEHR05 insert is inside `seed()`, gated by `FIXTURES_ENABLED` (`db.js` lines ~167–176, static inspection) |
| 5 | Existing dev DB keeps every expected historical row | automated-test verified | `stage6-3-migration-safety` test 3 (teachers, classes, settlements, coupons counts and a settlement amount); `stage6-2-legacy-migration` test 1 |
| 6 | Production-like DB migrates safely in a disposable copy | **runtime verified** | Real production-mode boot (`NODE_ENV=production`, throwaway secrets) on a full copy of a development database (database + `-wal` + `-shm` + `settings.key`). Two boots. Counts before and after: teachers 10, classes 6, reviews 4, settlements 3, coupons 1, coupon_controls 1, record_flags 11, data_migrations 1, users 8, teacher_accounts 3, wallet_tx 3 — **identical**; `migration_applied_at` unchanged. Evidence files: `/tmp/s63/prod-before.json`, `/tmp/s63/prod-after.json` |
| 7 | Process restart does not reactivate disabled records | automated-test verified | Real child processes: `stage6-2-legacy-migration` test 1 (restart #1 and #2); `stage6-3-migration-safety` test 5 (a deleted MEHR05 control is re-applied on the next run) |
| 8 | No migration deletes financial, booking, review, teacher, or audit history | automated-test verified + static inspection | Migration writes only to `coupon_controls`, `record_flags`, `data_migrations` (`legacy-data-migration.js`); no `DELETE`/`UPDATE` on business tables (static inspection). Count equality tests above |
| 9 | No accidental hiding of legitimate records by an overly broad name or id match | automated-test verified | `stage6-3-migration-safety` test 1 (renamed teacher 1 not flagged; reported in `needs_review`), test 2 (id 8 with a demo-like name not hidden); a demo flag needs id AND exact name |

## Robustness fix found in this stage

`hiddenTeacherIds` previously wrapped its two queries in `try { } catch { }` with no check. That would hide any database error (corrupt file, locked database, wrong column) as "nothing to hide", which can expose a hidden teacher. It now tolerates **only** `no such table`. Any other error is rethrown.
- Test: `stage6-3-migration-safety` test 6 (missing tables → empty set; a missing column in `teacher_accounts` → throws).
- Mutation: restoring the broad catch → test 6 fails (recorded in `STAGE6.3-TEST-REGRESSION.md`).

## MEHR05 (summary; detail in Stage 6.2 MEHR05 acceptance)

- Disabled by a `coupon_controls` row; the `coupons` row is kept (`stage6-3-migration-safety` test 4; runtime verified: quote with MEHR05 → 400 "invalid coupon").
- LEGIT10 unaffected (`stage6-3-migration-safety` test 4; `stage6-2-legacy-migration` test 2).
- No API path re-enables it. Static inspection: no route creates or updates `coupons` or `coupon_controls` (grep of `src/`). Only the seed (fixture-gated) and the migration write those tables.
- A deleted control is restored at the next boot (`stage6-3-migration-safety` test 5).

## Placeholder accounts and demo records

- Demo teacher profiles hidden on all public surfaces (see `STAGE6.3-LEGACY-TEACHER-VISIBILITY.md`). Their classes and history are kept.
- Placeholder mobiles refused in production at OTP request, OTP verify, session and `/auth/me` (`stage6-bootstrap` production test; runtime verified against the production copy: OTP request and verify → 403 `ACCOUNT_BLOCKED`, `/auth/me` → `{"user":null}`).
- Development fixtures still work in development (`stage6-bootstrap` "development database keeps the placeholder admin fixture").
- No default administrator is recreated in production (`stage6-bootstrap` test "fresh production database creates no fixed-number admin account").

## Owner action required

- Run the migration on the real production database and confirm MEHR05 is disabled and counts are unchanged. **Not done here.**
- Run `scripts/teacher-visibility-inventory.js` on a backup copy to size the unlinked-profile decision.
