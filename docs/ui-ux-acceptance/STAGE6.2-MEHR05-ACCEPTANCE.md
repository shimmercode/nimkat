# STAGE 6.2 — MEHR05 acceptance

## Requirement
Disable MEHR05 in production non-destructively, block it on every API path, preserve legitimate coupons, and do not delete financial history.

## Results

| Check | Status | Evidence |
|---|---|---|
| MEHR05 disabled by a control row, not deleted | automated-test verified | `stage6-2-legacy-migration` test 1 |
| Fresh database: no MEHR05 coupon row, control present | automated-test verified | legacy test 3 |
| Quote path refuses MEHR05 | automated-test verified | `quote()` uses `redeemableCouponPercent`; legacy test 2 |
| Direct booking path refuses MEHR05, no booking row written | automated-test verified (wallet method, test mode, no SMS) | legacy test 2 |
| Legitimate coupon LEGIT10 still accepted | runtime verified (`POST /api/bookings/quote` → 200, 10%) and automated-test verified | legacy tests 1–2 |
| Restart keeps MEHR05 disabled | automated-test verified | legacy test 1 |
| Repeated migration is a no-op | automated-test verified | legacy test 1 |
| `stage6-seed-policy` asserts MEHR05 absent from fresh seed | automated-test verified (4/4) | `stage6-seed-policy` |

## Why the booking test uses the wallet method
A gateway booking returns 503 before the coupon is checked, so it proves nothing about coupons. The test therefore uses the wallet method. A wallet booking with LEGIT10 returns 400 for a missing session time, so the test asserts only that the coupon refusal message is **absent**.

## Not verified
- Production database: **blocked** (no production access). **Owner action required** to run the migration and confirm MEHR05 is disabled there.
- Direct SQL access to a production-like DB by any path other than the API: static inspection only.

## Verdict
MEHR05 is disabled in the code and tests. Production verification is **owner action required**.
