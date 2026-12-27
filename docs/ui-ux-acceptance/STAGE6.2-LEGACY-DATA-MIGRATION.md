# STAGE 6.2 — Legacy data migration

Status key: **implemented** · **automated-test verified** · **runtime verified** · **static inspection** · **blocked** · **owner action required**

## What the migration does (implemented)

Module: `backend/src/legacy-data-migration.js`, called at the end of `backend/src/db.js` (`applyLegacyDataMigration`). Migration id is recorded in `data_migrations`.

| Concern | Behaviour | Evidence |
|---|---|---|
| MEHR05 (5% development coupon) | Row is **not deleted**. A `coupon_controls` row with `status='disabled'` is inserted. Quote and booking refuse it. | automated-test verified (`stage6-2-legacy-migration` tests 1–3) |
| Legitimate coupons (e.g. LEGIT10) | Untouched; still quote at 10%. | automated-test verified (test 2); runtime verified (`POST /api/bookings/quote` with LEGIT10 → 200, `coupon_percent` 10) |
| Demo teachers 1–7 | Flagged `record_flags.demo_hidden` **only when the stored name equals the seeded demo name**. A teacher id 1–7 with a different name is reported `needs_review`, not hidden. | automated-test verified (tests 1, 3); static inspection of `DEMO_TEACHERS` logic |
| Non-approved teacher profiles | Profiles linked to a `teacher_accounts` row with status ≠ `approved` are hidden from public listing and detail routes (404). Rows are not changed. | automated-test verified (teacher-legacy test 5) |
| Placeholder accounts | Denied at OTP, session and `/auth/me` in production (see MEHR05 and E). Rows are not deleted. | automated-test verified (`stage6-bootstrap`) |
| Repeatability | Second run changes nothing: controls, flags, `applied_at`, coupons and counts identical. | automated-test verified (legacy test 1) |
| Restart | Migration state survives a process restart. | automated-test verified (legacy test 1; `stage6-restart`) |
| Fresh database | No MEHR05 row, no demo teachers, no flags; MEHR05 control present but defensive. | automated-test verified (legacy test 3) |

## Counts (legacy development database, before/after)

Teachers 7, coupons 1 (MEHR05 5%), users 4, classes 5, settlements 3, reviews 3 — **all preserved**. `coupon_controls` 1, `record_flags` 11, `data_migrations` 1.

## Financial history

No ledger, wallet, settlement, booking or coupon row is deleted or rewritten. The migration only inserts control/flag/migration rows.

## Automated suite result

Full backend suite: **241 / 241 pass** (run after all Stage 6.2 changes). See `STAGE6.2-REGRESSION.md`.

## Caveats and owner action required

- **Production migration not run.** No production database access was available. The owner must run the migration on the real database and verify counts. **Owner action required.**
- Visibility rule changed owner-visibly: a pending or rejected teacher profile is now hidden publicly (before this change it was listed). Intended by the owner's requirement; flagged for confirmation.
- Unlinked teacher profiles (no `teacher_accounts` row) are **not** hidden by this rule. Owner decision pending.
- The `services.test.js` (Stage 5) availability test was updated in one assertion: a *pending* teacher's schedule now returns 404 publicly instead of an empty list. This follows the new visibility rule. The approved-only behaviour is still asserted. This is a deliberate, disclosed change to a Stage 5 test file, not a weakening.
