# Stage 6.7 Continuation — Playwright Spec Migration

Status of the migration: **implemented and type-checked; not executed in a browser.** Every migrated spec currently fails at `browserType.launch` because no Chromium executable is installed. None of the four specs has passed end to end.

## Migrated files (no hardcoded demo or first-ID assumption)

| Spec | Fixture use | Real flow used | Assertion intent |
|---|---|---|---|
| `frontend/tests/e2e/page-editor.spec.ts` | `fx.teacherId`, `fx.classId`, `fx.teacherName`; `beforeAll` ensures the published agreement and approves the fixture; `afterAll` restores the agreement if it was changed | Real onboarding submit, real admin review, real agreement PUT | Live edit → draft → publish → SSR and browser on the fixture's public pages; student cannot use editor; draft isolation; responsive widths; OTP session behaviour |
| `frontend/tests/e2e/remaining-flows.spec.ts` | `fx` for coupon and booking; `appProfile` for the 12-step application | Real 12-step application, real admin approval, real owner-only voucher | Owner-only capped code; approved booking box applies real quote; teacher quote for a voucher not owned by the booking account returns 400 with the exact voucher message (`کد تخفیف متعلق به این حساب نیست یا معتبر نیست.`); private invitations, chat, moderation, pagination |
| `frontend/tests/e2e/zz-next-modules.spec.ts` | Negative: unapproved profile → 404 and no review section. Control: approved fixture renders the honest review disclaimer | Real admin review; agreement restored in `finally` | Hidden teacher is not disclosed; approved teacher shows honest review disclaimer; analytics and consent defaults |
| `frontend/tests/e2e/zz-operations.spec.ts` | Fresh fixture approved through real onboarding and real review; agreement changed with `legalChanged=true` | Real onboarding, real review, real agreement change | Weekly schedule → unanimous reschedule → partial/full refund → dashboard and support assignment. Global settings restored in `finally` |

Shared helper: `frontend/tests/helpers/nondemo-teacher.ts` (exports `newFixtureTag`, `fixtureMobile`, `createFixtureProfile`, `cleanupFixtureProfile`, `ensurePublishedAgreement`, `restoreUnpublishedAgreement`, `approveFixtureTeacher`). It refuses demo IDs 1–7 and approves only through the real flow.

## Change in this segment

- `restoreUnpublishedAgreement` and the `GET /api/admin/teaching` read inside `ensurePublishedAgreement` now pass `admin.headers`. The earlier code called the admin GET without the session, so the response had no `agreement` and `restoreUnpublishedAgreement` threw `TypeError` (`nondemo-teacher.ts:75`). The read now asserts `ok()` before using the body, so an authentication failure surfaces as an explicit assertion.
- Assertion count and intent unchanged.

## Verification of the migration (what was and was not run)

| Check | Result | Evidence |
|---|---|---|
| TypeScript, app config | exit 0 | `regression/tsc-app.log` |
| TypeScript, specs config | exit 0 | `regression/tsc-specs.log` |
| Playwright discovery | 51 tests / 11 files, exit 0 | `regression/playwright-list.txt` |
| Fixture mutants M1–M5 (backend guards) | all caught | `mutation-results.txt` |
| Spec `page-editor` isolated | 6 failed, 3 did not run, exit 1 | `browser-runs/23-spec-page-editor-after-fix.log` |
| Spec `remaining-flows` isolated | 3 failed, exit 1 | `browser-runs/24-spec-remaining-flows.log` |
| Spec `zz-next-modules` isolated | 3 failed, exit 1 | `browser-runs/24-spec-zz-next-modules.log` |
| Spec `zz-operations` isolated | 1 failed, exit 1 | `browser-runs/24-spec-zz-operations.log` |
| All failures' cause | `browserType.launch`: `chromium_headless_shell-1248` missing | same logs |

Classification:
- **Implemented:** the four migrated specs and the helper.
- **Tested-passed:** type-checks and discovery (static only).
- **Tested-failed:** the four specs in browser run (launch failure, not a product or assertion result).
- **Not-run:** full 51-test suite (same launch failure is certain; it would only produce more of the same).
- **Inspected-only:** the helper flow logic, including the admin-session header fix, has not been exercised past the browser launch.

## Known secondary effect (explained, not a migration defect)

In `page-editor`, the first browser-launch failures make Playwright restart the worker. Each restart reruns `beforeAll`, which requests an admin OTP for the same mobile again. The API allows one OTP per mobile per 60 seconds (`retry_after: 60`), so the second request returns `429 RATE_LIMITED`, and the helper reports "E2E tests require development OTP mode." The limiter was not weakened. Once a browser is available the worker should not restart, and this cascade should not occur. This must be confirmed by a browser run.
