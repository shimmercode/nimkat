# Stage 6.6 — F1: Friendly Route Response for Hidden Teachers

**Status: CLOSED** (direct evidence: a regression test that fails on the pre-change code and passes on the new code; full backend suite passes).

## Problem (before)

`POST /api/friendly` (`backend/src/modules/commerce/friendly.js`) checked the class and then called `scheduling.validate()`, which rejects non-approved teachers with **422**. A hidden teacher therefore got a different status and a different message from an unknown class (**404**). That difference revealed approval state. The same approval check also ran on the existing-group **accept** and **pay** routes.

## Change

A single helper, `hiddenClass(cls)`, returns true when the class is missing or its teacher is in `hiddenTeacherIds(db)` (the same HIDE source used by the existing visibility guards). It is checked **before** any approval-state check, at three sites:

1. `POST /api/friendly` (create): before `scheduling.validate()`. Hidden → `404` `کلاس دوستانه پیدا نشد.` (identical to the unknown-class answer).
2. `POST /api/friendly/invitations/accept`: before the group's `scheduling.validate()`.
3. `POST /api/friendly/:id/pay`: before the share and wallet checks, so an unfunded wallet cannot reveal approval state through a `402`.

Both existing guards are unchanged: `finance.quote` (404 for hidden) and `scheduling.validate` (422 for unapproved). No booking, seat, group, member, capacity, journal, or ledger write is reachable for a hidden teacher.

The frontend (`frontend/src/views/panel/Commerce.jsx`) calls `act()`, which catches the thrown error and shows `e.message`. The 404 carries the same Persian message as an unknown class, so the UI needs no change.

## Contract decision

The directive asked for 404. `docs/technical/COMMERCE-STATUS.md` defines no error contract for hidden teachers, and no active client depends on the 422 for this path. The change is therefore the directive's intended contract, not a break. The earlier Stage 6.5 finding F-1 (422 vs 404) is resolved by this directive; the 6.5 reports are not rewritten.

## Evidence

| Check | Result | File |
|---|---|---|
| New test, post-change | 3/3 pass | `evidence-stage6.6/friendly-404-test-output.txt` |
| New test, pre-change `friendly.js` (disposable copy) | create 422, accept 422 → 2 fail, 1 pass | `evidence-stage6.6/friendly-mutation-result.txt` |
| Full backend suite | 287/287, exit 0 (was 284; +3 new) | `evidence-stage6.6/backend-npm-test-full.txt` |
| Stage 6.4 / 6.5 friendly & legacy-HIDE tests | pass (6.5 test asserts a 4xx range; still passes with 404) | full suite |

Test coverage details:
- Create: hidden → 404; body byte-identical to unknown-class 404; no approval words in body; no row written in any table counted (bookings, seats, groups, members, journals, ledger entries, capacity).
- Create control: approved teacher → 201.
- Accept: group created and invitation issued while approved; approval then revoked (`UPDATE … status='pending'`, a revocation only, nothing fabricated); accept → 404 with no row written.
- Pay: a joined member on that group → 404 with no row written. Note: the pay path's 404 is verified post-change; the pre-change response for pay was not separately recorded, so the pay mutation claim is limited to the post-change result.

## Limits

- The test uses a disposable temporary database and throwaway fixtures only. It proves behavior in that environment, not on any deployment.
- No browser test of the friendly form was run (see the browser report).

## Addendum (Stage 6.6 follow-up)

The pay limitation above is now resolved. The old-code Pay response was recorded on a reconstructed pre-6.6 tree and compared with the new code under identical fixtures. Funded-wallet hidden Pay: old **422** (discloses "teacher account not yet approved"), new **404** (unknown-class message). Unfunded: old 402, new 404. The approved control is unchanged. Full results: `STAGE6.6-FOLLOWUP-FRIENDLY-PAY-REGRESSION.md`. This addendum does not change the original findings above.
