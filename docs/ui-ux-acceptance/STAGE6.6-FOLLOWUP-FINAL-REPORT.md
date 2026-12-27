# Stage 6.6 Follow-up — Final Report

**Overall verdict: PARTIAL.** Mandatory items F2, F3, and F4 remain unresolved. Stage 7 was not started. Stopped for owner review.

## Item status

| Item | Required status | Result | Detail |
|---|---|---|---|
| F1 Pay old/new comparison | CLOSED or BLOCKED | **CLOSED** | `STAGE6.6-FOLLOWUP-FRIENDLY-PAY-REGRESSION.md`. Old code, funded wallet: 422 (discloses approval). New code: 404 for both wallet states. Approved control unchanged. Regression test fails on old code, passes on new code. |
| F2 Release bundle authority | OWNER DECISION REQUIRED or EVIDENCE ESTABLISHED | **OWNER DECISION REQUIRED** | `STAGE6.6-FOLLOWUP-RELEASE-DECISION-BRIEF.md`. Repository evidence neither establishes current operational use nor establishes historical supersession. Question: is this bundle a historical frozen snapshot, or still an intended delivery/installation artifact? |
| F3 Browser acceptance | READY or BLOCKED | **BLOCKED — AUTHORIZED BROWSER RUNTIME REQUIRED** | `STAGE6.6-FOLLOWUP-BROWSER-READINESS.md`. No browser binary; Playwright 1.64.1 cache holds no browser; no display; no disposable environment running. Fixture conflict: specs need demo IDs 1 and 2 approved, while the directive asks for non-demo fixtures. Owner decision needed. |
| F4 Production NODE_ENV | VERIFIED or BLOCKED | **BLOCKED** | `STAGE6.6-FOLLOWUP-PRODUCTION-ENV-EVIDENCE-REQUEST.md`. No owner-provided evidence. Repository text is not runtime evidence. |

## Work done in this follow-up

- **Code change:** none to production code in this follow-up. `friendly.js` is unchanged from the end of Stage 6.6.
- **Test added:** `backend/tests/stage6-6-followup-friendly-pay.test.js` (1 test, disposable DB, funded-wallet Pay for a hidden teacher).
- **Evidence:** `evidence-stage6.6-followup/` (probe, JSON outputs, test outputs, backend and frontend results, bundle manifest, preservation check).
- **Addendum:** a dated addendum appended to `STAGE6.6-FRIENDLY-RESPONSE-CLOSURE.md` pointing to the F1 follow-up. Original text not rewritten.

## Verification (actual results)

| Check | Exit | Result |
|---|---|---|
| Backend `npm test` (full) | 0 | 288/288 pass (was 287; +1 follow-up test) |
| Friendly-focused tests (Stage 6.6, follow-up, 6.5, services) | — | 70/70 pass |
| Follow-up Pay test on current code | — | 1/1 pass |
| Follow-up Pay test on old code (disposable copy) | — | 1 fail (`expected 404, actual 422`), as designed |
| Frontend `tsc --noEmit` | 0 | clean |
| Frontend `vitest run` | 0 | 35/35 pass (8 files) |
| Frontend `npm run build` | 0 | clean |
| Playwright inventory (listing only) | — | 51 tests, none executed (earlier Stage 6.6 run) |

## Preservation (verified)

- Branch `arena/6dad5e75-nimkat`; HEAD `4901124c3b098c23ab8497e23c3b8f6ba62f0027` (unchanged).
- Staged files: 0. Stashes: 0. No commit, push, merge, tag, release, deploy, or Render change.
- Tracked modified files: 27 (unchanged from end of Stage 6.6).
- Stage 6.6 changed-file hashes: OK. Stage 6.5 post-state hash list: all OK.
- Frozen bundle: no diff against HEAD; 323 internal checksums OK; 324 files match the follow-up manifest byte-for-byte. Not modified.
- Homepage files (`frontend/src/views/Home.jsx`, `frontend/src/blocks/home-blocks-1.jsx`): no diff against HEAD.
- Historical reports (`STAGE6.3-*`, `STAGE6.4-*`, `STAGE6.5-*`): no diff against HEAD.
- Status entries (`-uall`): 261, reconciled as 242 + 1 test + 4 reports + 14 evidence files.

## Things the owner should know

- **Behaviour change on the unfunded Pay path:** a hidden teacher's Pay with an unfunded wallet changed from 402 to 404. Approved teachers are unaffected. This follows the directive's consistent-404 requirement.
- **Fixture conflict for F3:** approving demo IDs 1 and 2 in a disposable database, or re-pointing the specs, both need an owner decision. Neither was done.
- **`page-editor` login mobile `09123334455`** is not a seeded user; it would need a fixture.

## Owner decisions and inputs needed

1. **F2:** Is `releases/nimkat-final-release/` a historical frozen snapshot, or still an intended delivery/installation artifact?
2. **F3:** Provide an authorized browser runtime (a path to an approved Chromium via `CHROMIUM_EXECUTABLE_PATH`, or an approved installation source). Choose the fixture option for the demo-ID conflict: (a) approve demo IDs 1 and 2 in a disposable DB; (b) re-point the specs to approved non-demo teachers, with review; or (c) keep the four specs blocked.
3. **F4:** Provide sanitized, owner-captured evidence of the running service's effective `NODE_ENV`, following the request document. No credentials are requested.

## Stop

Stage 7 has not started. No commit or push has been made. No deployment has been made. Awaiting owner review and explicit authorization.
