# STAGE 6.7 — Playwright Spec Migration

**Scope:** `page-editor`, `remaining-flows`, `zz-next-modules`, `zz-operations` (authorized by owner decision D2). Test code only. No runtime, HIDE, auth or role code changed. No assertion was weakened; the changes below are listed per assertion.

## Status summary
| Item | Status |
|---|---|
| Demo ID dependencies removed from all four specs | implemented · inspected-only (grep: no `teachers/1|2`, `classes/5`, `teacher_id===1`, `selectOption('1')` remain in migrated paths) |
| Specs compile (TypeScript, strict off, ESM) | tested-passed (`specs-typecheck.log`, exit 0) |
| Playwright lists all 51 tests in 11 files | tested-passed (listing only) |
| Any spec **executed** in a browser | **not-run · blocked** (no browser; see Browser report) |
| Mutations of the spec-level assertions | not-run (require browser); HTTP-level mutants run on backend (see Fixture report) |

## Shared helper (new): `frontend/tests/helpers/nondemo-teacher.ts`
- `createFixtureProfile(tag)` — spawns the guarded backend CLI in the disposable DB; returns SQLite-generated `teacherId`/`classId`. Refuses unless `NODE_ENV` is explicitly `test`/`development`, `NIMKAT_E2E_FIXTURES=1`, and `NIMKAT_DATA_DIR` is absolute. Refuses demo IDs.
- `approveFixtureTeacher(baseURL, admin, profileId, mobile, label)` — **real** OTP login (student-role account; role is not read from the request) → real onboarding draft/submit under the currently published agreement → real admin review bound to the generated profile and the `version` read from `GET /api/admin/teaching`. No approval shortcut, no runtime bypass.
- `ensurePublishedAgreement` / `restoreUnpublishedAgreement` — the route only appends versions, so restoration appends an unpublished version with the same text (audit history retained).
- `fixtureMobile()`, `newFixtureTag()` — unseeded per-run mobile (`0919…`) and tag.

## Per-spec changes
### `page-editor.spec.ts`
- `teacher-profile` case: `/teachers/1` → `/teachers/${fx.teacherId}` (approved fixture). Case list built after fixture approval; test registration iterates fixed slugs and looks up the case at run time (needed because IDs are known only in `beforeAll`).
- `class-detail` case: `/classes/5` → `/classes/${fx.classId}`.
- SSR test: `/teachers/2` + `h1 = 'امیر رضایی'` → `/teachers/${fx.teacherId}` + `h1 = fx.teacherName`.
- Five-width test: `/teachers/1`, `/classes/5` → dynamic IDs.
- Agreement: ensured published before approval; restored in `afterAll` if this spec published one.
- **Preserved:** the `student cannot use the page editor` test (mobile `09123334455`, created by OTP on first login) is unchanged; it has no demo dependency, so no seeding was added.

### `remaining-flows.spec.ts`
- Two fixtures in `beforeAll`: `fx` (approved, for coupon and booking) and `appProfile` (unapproved, for the 12-step application UI).
- 12-step application: admin profile select `selectOption('1')` → `selectOption(String(appProfile.teacherId))`. The UI approval path itself is unchanged.
- Coupon test: `classId:5` → `fx.classId` (teacher and guest quotes), `/classes/5` → `/classes/${fx.classId}`.
- **Strengthened** teacher-held coupon assertion: previously only `status 400`. Now also asserts the body error `کد تخفیف متعلق به این حساب نیست یا معتبر نیست.` (exact text from `payments/vouchers.js` `lookup`). This ensures the 400 is the ownership rule, not an invalid fixture. The expected message was verified by reading the source; **it has not been observed in a running browser test**.
- Coupon arithmetic preserved: `coupon_off` 1000 is the reward cap; fixture price 280000 ensures the cap is reached.
- Teardown (`afterAll`) restores the agreement and club config as before.

### `zz-next-modules.spec.ts`
- Tests 1–2 unchanged (no demo dependency).
- SSR test split into a **negative** and a **control**:
  - Negative: an UNAPPROVED fixture profile → `status 404` (HIDE), no `رضایت‌های منتشرشدهٔ شاگردها` heading, no fabricated `زهرا کریمی`, no `همه‌ی ۳۲۰ نظر`.
  - Control: a REAL-approved fixture → review heading visible, honest disclaimer visible, the same fabricated strings absent.
- Agreement restored in `finally`; admin API context disposed.
- Caveat (not run): the `status 404` expectation is from the page's `notFound()` path; it should be confirmed when a browser runs.

### `zz-operations.spec.ts`
- The reuse branch that approved teacher 1 (`approved` lookup, else `teacherId:1, version:1`) is **removed**. Each run creates a fresh non-demo fixture approved through the real flow.
- The agreement is published as before (`صرفاً متن آزمون عملیاتی`) inside `try`; `legalChanged` triggers the existing restore in `finally`.
- Class selection: `c.teacher_id===1` → `c.id===fx.classId`; added `expect(cls)` that the fixture class is visible only after real approval.
- `/teachers/1` → `/teachers/${fx.teacherId}`.
- Global settings (club config, agreement) restored in `finally`, as before.

## Order and state
`playwright.config.ts` sets `workers: 1` and `fullyParallel: false`, so the four specs run sequentially. Each spec creates its own fixture rows, so no spec depends on another's fixture. Global settings are still shared; the restore steps above keep them restored even on failure.

## Assumptions that must be confirmed by a browser run
1. Admin UI labels and selectors used in `remaining-flows` test 1 still match after the profile select change (value only changed).
2. `zz-next` negative expects HTTP 404 for an unapproved profile.
3. `zz-operations` booking flow against the fixture class (price/capacity equal to the original demo-class assumptions: capacity 5, taken 0).
