# Stage 6.6 Follow-up — F1: Friendly Pay Old/New Regression

**Status: CLOSED for the Pay path** (direct old-code and new-code execution on identical disposable fixtures; automated regression test fails on the old code and passes on the new code).

## Method

- Probe: `evidence-stage6.6-followup/pay-probe.js`. Runs in a fresh disposable temporary database (`NIMKAT_DATA_DIR` in the OS temp directory, removed after each run). `NODE_ENV=test`. No production, Render, or external system was touched.
- **Old implementation** (reconstructed): the current working tree with `backend/src/modules/commerce/friendly.js` replaced by its HEAD version. The HEAD version was verified by SHA-256 to equal the pre-Stage-6.6 file (`688e7981…`). The only other `backend/src` difference between the old and current trees is `friendly.js` (checked with `diff -rq`). The reconstruction is therefore exact for `src/`.
- **New implementation**: current working tree (`friendly.js` SHA-256 `6ac9d5ca…`).
- Identical setup on both trees:
  - Hidden teacher: teacher 91, class 91 (friendly), one future occurrence.
  - Teacher approved, group created (201) and invitation accepted (200) while approved. The group is `forming`; the member is `joined`.
  - Approval then revoked (`teacher_accounts.status = 'pending'`). No approval was fabricated.
  - Member: a student account (`09120000004`), role verified as `student`.
  - Request: `POST /api/friendly/:id/pay`, body `{ key, expectedShareToman: 176000 }`, where `176000` is the stored group `share_toman`.
- Scenarios:
  1. `hidden_pay_unfunded_wallet`: wallet balance 0.
  2. `hidden_pay_funded_wallet`: wallet funded with 500,000,000 rial by a fixture ledger row.
  3. `approved_control_pay`: approval restored; same request shape.

## Results

| Scenario | Old implementation (pre-6.6) | New implementation (current) |
|---|---|---|
| Hidden, unfunded wallet | **402** `کیف پول کافی نیست؛ هر عضو باید کیف پول خودش را از درگاه شارژ کند.` (insufficient wallet) | **404** `کلاس دوستانه پیدا نشد.` (unknown-class message) |
| Hidden, funded wallet | **422** `حساب مدرس هنوز تأیید نشده است.` ("the teacher's account has not yet been approved") | **404** `کلاس دوستانه پیدا نشد.` |
| Approved control | **200** success; member `paid`; one payment journal and two entries | **200** success; identical effect |

Row counts before and after each request (`pay-probe-old.json`, `pay-probe-current.json`):

| Scenario | bookings | booking_seats | friendly_groups | friendly_members | ledger_journals | ledger_entries | class taken |
|---|---|---|---|---|---|---|---|
| Hidden, unfunded — old and new | 1 → 1 | 2 → 2 | 1 → 1 | unchanged | 0 → 0 | 0 → 0 | 0 → 0 |
| Hidden, funded — old and new | 1 → 1 | 2 → 2 | 1 → 1 | unchanged | 1 → 1 | 1 → 1 | 0 → 0 |
| Approved control — old and new | 1 → 1 | 2 → 2 | 1 → 1 | joined,joined → joined,paid | 1 → 2 | 1 → 3 | — |

## Findings

1. **Old code disclosed approval state** on the funded-wallet path: the 422 message states the teacher account is not approved. This is the disclosure Stage 6.6 F1 addresses.
2. **Old code did not disclose approval on the unfunded path** (402 is the wallet response). An approved teacher with an unfunded wallet would also get 402, so the status alone does not reveal approval. The new code changes this path from 402 to 404. This is a deliberate consequence of the directive's consistent-404 requirement for hidden teachers, and it does not affect approved teachers.
3. **New code returns 404 before any wallet-related response.** Both wallet states return the same 404 and the same body. The wallet check is not reached for a hidden teacher.
4. **No unintended write in either version.** In both hidden scenarios, no booking, seat, group, member, journal, or ledger row changed. The approved control writes the expected payment journal on both versions; that write is the intended approved-path behaviour and is identical across versions.
5. **Approved behaviour unchanged.** The control returns 200 with the same group and payment effect on both trees.

## Automated regression test

- `backend/tests/stage6-6-followup-friendly-pay.test.js` (new, 1 test, disposable DB). Uses a funded wallet and asserts:
  - status 404;
  - the unknown-class message;
  - no approval or wallet words in the body;
  - no change in booking, seat, group, member, journal, or ledger counts.
- Current implementation: **1/1 pass** (`evidence-stage6.6-followup/pay-test-current-output.txt`).
- Old implementation (disposable copy): **1 fail**, `expected 404, actual 422` (`evidence-stage6.6-followup/pay-test-old-output.txt`). The test detects the regression.

## Limits

- The old tree is a reconstruction. It was verified by hash for `friendly.js` and by `diff -rq` for the rest of `src/`. It was not a Git checkout of an older commit, because the pre-6.6 working tree contains uncommitted work from Stages 6.4 and 6.5 that must not be discarded.
- The test uses fixture data only. It shows behaviour in this environment, not on any deployed system.
- The earlier Stage 6.6 F1 report stated that the old Pay response was not recorded. That limitation is now closed by this follow-up. The earlier report is not rewritten; an addendum points here.
