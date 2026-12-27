# Stage 6.7 Continuation — Fixture Isolation and Security

## Controls (implemented)

- **Generated IDs.** `createNonDemoFixture` lets SQLite assign teacher and class IDs. No ID is hardcoded. `DEMO_IDS` (1–7) are refused by the fixture and by the helper.
- **Environment guard.** `nondemo-fixture-cli.js` requires `NODE_ENV` set to `test` or `development`, `NIMKAT_E2E_FIXTURES=1`, and an absolute `NIMKAT_DATA_DIR` outside the repository's demo data directory.
- **Tag validation.** `assertTag` allows `^[A-Za-z0-9_-]{4,40}$` only.
- **No approval shortcut.** The fixture creates a profile in pending state. Approval happens only through the real onboarding submit and the real admin review route. The fixture never writes an approved state directly.
- **Cleanup.** `cleanupNonDemoFixture` deletes only the fixture's own rows and retains any row that has dependents (bookings, reviews, ledger lines). It does not delete financial, audit, or legacy records.
- **Pre-approval hiding.** Unapproved teachers return 404 on the public teacher endpoint and are absent from `GET /api/classes`.
- **Booking/quote bypass refused.** Quote and booking for an unapproved teacher are refused by the hidden-teacher guard in `backend/src/modules/payments/index.js`.

## Test evidence

| Test | Result | Evidence |
|---|---|---|
| `backend/tests/stage6-7-nondemo-fixture.test.js` (6 tests) | pass 6, fail 0, exit 0 | `regression/fixture-tests.log` |
| Backend full suite (294 tests) | pass 294, fail 0, exit 0 | `regression/backend-npm-test.log` |
| Mutant M1: public teacher hidden check removed | caught (exit 1) | `mutation-results.txt` |
| Mutant M2: hidden set emptied | caught | same |
| Mutant M3: fixture environment guard disabled | caught | same |
| Mutant M4: demo-target refusal removed | caught | same |
| Mutant M5: cleanup dependency check removed | caught | same |
| Live disposable HTTP smoke (Stage 6.7 final) | before approval 404; after real admin approval 200 | `evidence-stage6.7-final/05-live-approval-smoke.json` (HTTP only, not browser E2E) |

## Security posture (unchanged)

- No test-only authentication bypass was added to runtime code.
- No change to OTP rate limits, verify limits, CSRF, role model, or session rules. The OTP cooldown was not raised or bypassed.
- No real users, production secrets, or production database were used.
- The fixture helper's admin session is obtained through the normal OTP flow on the disposable database only.

## Known limitation

- Browser E2E for these flows has not run (see `STAGE6.7-CONTINUATION-BROWSER-EXECUTION-RESULTS.md`). Security controls are tested at API/unit level only.
