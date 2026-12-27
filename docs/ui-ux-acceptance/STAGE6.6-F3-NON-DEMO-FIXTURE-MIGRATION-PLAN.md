# Stage 6.6 — F3 Non-Demo Fixture Migration Plan

**Status: PLAN READY / OWNER APPROVAL REQUIRED.** This is a proposal. No spec, fixture, helper, seed, or application code was changed. No fixture was created. Implementation requires explicit owner authorization.

Evidence: `evidence-stage6.6-owner-decisions/spec-inventory.sh` and `spec-inventory-output.txt` (re-runnable, read-only).

## 1. Why the four specs fail now (verified in source)

- `backend/src/legacy-data-migration.js` defines `DEMO_TEACHERS` = IDs **1–7**.
- Under HIDE, a demo teacher is visible only when `teacher_accounts.status = 'approved'` for that ID (`hiddenTeacherIds`).
- `backend/src/db.js` seeds teachers 1–7 and classes (e.g. class 5, owned by teacher 1). It seeds **no** `teacher_accounts` rows. On a fresh disposable database every seeded teacher is hidden, so `/teachers/1` and `/teachers/2` return not-found.

## 2. Per-specification analysis

### `page-editor.spec.ts` (156 lines)
1. **Hard-coded IDs:** `/teachers/1` (×2), `/teachers/2` (×1), `/classes/5` (×2). The `teacher-profile` editable page is shared by every teacher (`frontend/src/app/(public)/teachers/[id]/page.tsx` uses `teacher-${id}` or falls back to `teacher-profile`), so `/teachers/1` in the test is only a navigation path, not a data dependency.
2. **Mobiles:** admin `09120000000` (seeded admin); `09123334455` (not seeded). The Stage 6.6 probe showed an unseeded mobile is created as a **student** on first OTP login, so this does not need seeding. Correction to the earlier follow-up, which said it needed a fixture.
3. **Teacher profile fields:** the SSR `h1` must equal `امیر رضایی`, the seeded name of demo teacher 2. That text comes from `backend/src/db.js` (line ~233) **and** from static homepage content (`frontend/src/views/Home.jsx` line 42, `frontend/src/blocks/home-blocks-1.jsx` line 321). The homepage is under an owner KEEP decision and must not change.
4. **Approval records:** `/teachers/2` must be approved to be visible under HIDE.
5. **Classes:** `/classes/5` is owned by demo teacher 1; it must be visible, which requires an approved teacher 1.
6. **Student role:** the "student cannot use the page editor" test needs a valid student login.
7. **Homepage dependency:** the `h1` assertion relies on demo content (see 3).
8. **Dynamic approved teacher:** yes, for the editor and SSR tests, with the `h1` assertion changed to the fixture teacher's name. The class assertion needs a fixture class.

### `remaining-flows.spec.ts` (36 lines)
1. **Hard-coded IDs:** `selectOption('1')` on the admin review form's "پروفایل مدرس" (teacher profile) select; `classId: 5` and `/classes/5` (booking quote, expected 400/401 checks).
2. **Mobiles:** admin `09120000000`; student `0915`+suffix; teacher `0916`+suffix (dynamic, created on login).
3. **Teacher profile fields:** the 12-step onboarding flow fills the profile through the UI; no pre-existing profile fields are asserted.
4. **Approval records:** approval happens through the **real** admin review (`ثبت بررسی`), which requires `teacherId` to match an existing `teachers` row (see section 4).
5. **Classes:** class 5 (teacher 1) for booking quote checks.
6. **Global state:** changes `agreement` and club config; restored in `afterAll` using `originalAgreement`/`originalConfig`/`originalPolicy`.
7. **Homepage dependency:** none found.
8. **Dynamic approved teacher:** yes. The review select must choose the fixture profile's option value instead of `'1'`; the class check must use a fixture class id.

### `zz-next-modules.spec.ts` (22 lines)
1. **Hard-coded IDs:** `/teachers/1` (SSR, JavaScript disabled) only.
2. **Mobiles:** parent `0927`+suffix, student `0926`/`0928`+suffix, admin `09120000000`. All dynamic or seeded admin.
3. **Profile fields:** the SSR test asserts the review section heading (`رضایت‌های منتشرشدهٔ شاگردها`) and the disclaimer text, and asserts that demo review strings (`زهرا کریمی`, `همه‌ی ۳۲۰ نظر`) are **absent**.
4. **Approval:** teacher 1 must be visible.
5. **Classes:** none.
6. **Global state:** none in this spec's teacher test.
7. **Homepage dependency:** none in the SSR assertions.
8. **Dynamic approved teacher:** yes. The absence assertions remain meaningful for a teacher with zero published reviews. **Verify at run time** that the heading still renders with zero reviews; this has not been observed.

### `zz-operations.spec.ts` (25 lines)
1. **Hard-coded IDs:** `teacherId: 1` in the review call; `teacher_id === 1` in two lookups; `/teachers/1` (slot booking); a class filter by teacher 1 (`classes.find(c => c.teacher_id === 1 && capacity > taken)`).
2. **Mobiles:** admin `09120000000`; student `0922`+suffix; teacher `0923`+suffix (dynamic).
3. **Profile fields:** onboarding PUT and submit with `profile` data; `profileVerified: true` on review.
4. **Approval:** approves the applicant with `teacherId: 1` (a **demo** ID) when no approved application for teacher 1 exists. This approves a demo profile in the disposable database.
5. **Classes:** requires an existing class for teacher 1 with free capacity; creates occurrences through `/api/admin/teaching/occurrences` (admin route, exists).
6. **Global state:** changes `agreement` (`/api/admin/teaching/agreement`) and club config (`/api/admin/club/config`); restored in `finally`.
7. **Homepage dependency:** none.
8. **Dynamic approved teacher:** yes, with the same fixture requirement as in section 4.

## 3. Constraint found: no application route creates teacher profiles or classes

- `teachers` rows: inserted only by the seed in `backend/src/db.js` (and the test fixtures). No API route creates a profile.
- Approval (`POST /api/admin/teaching/applications/:id/review`) requires `teacherId` to match an existing `teachers` row and no other account linked to it (`backend/src/modules/scheduling/index.js` lines 13–26).
- `classes` rows: inserted only by the seed. No route creates a class.
- **Consequence:** a "dynamically created non-demo approved teacher" cannot be created through the application's own API. It needs a **disposable-database fixture helper** that inserts one `teachers` row and one `classes` row. The approval itself must still go through the real admin review route. Nothing in the approval policy is changed.

## 4. Proposed fixture design (for owner approval)

- **Scope:** disposable temporary database only (`NIMKAT_DATA_DIR` in the OS temp directory), `NODE_ENV=test`. Refuses to run if production or a non-temporary path is detected.
- **Teacher profile:** insert one `teachers` row with an ID allocated at runtime (`MAX(id)+1`, which is above the demo range 1–7), a fixture name, and the minimal required columns from the seed schema. Not demo-flagged. Not in `DEMO_TEACHERS`.
- **Class:** insert one `classes` row with `teacher_id` = that ID, a capacity, and a price, plus occurrences through the admin route.
- **Approval:** teacher completes onboarding through the API and admin approves through `POST /api/admin/teaching/applications/:id/review` with that dynamic `teacherId`. Real approval, not a direct `teacher_accounts` insert.
- **Students/admin:** OTP login as today (students are created on login; admin is the seeded admin).
- **Spec changes:** replace `/teachers/1`, `/teachers/2`, `/classes/5`, `selectOption('1')`, `teacherId: 1`, and `teacher_id === 1` with values from the fixture helper. Replace the `h1` name assertion for teacher 2 with the fixture name. Keep every behavioural assertion.
- **Homepage:** not changed. The `امیر رضایی` assertion is removed from the specs; the homepage keeps its static content (owner KEEP).
- **HIDE:** unchanged. Demo IDs 1–7 remain hidden unless approved; the specs will no longer depend on them.
- **Authorization policy:** unchanged. No new role, no bypass, no Editor role.
- **Real data:** none. All mobiles, names, and records are fixtures created in the disposable database.

## 5. Smallest set of files that would change (after approval)

| File | Change |
|---|---|
| `frontend/tests/helpers/` (new helper, e.g. `non-demo-fixtures.ts`) | Creates the teacher profile and class in the disposable DB and returns IDs/names. Owner must approve the helper's scope. |
| `frontend/tests/e2e/page-editor.spec.ts` | Replace 4 fixed IDs/names; keep assertions. |
| `frontend/tests/e2e/remaining-flows.spec.ts` | Replace `selectOption('1')` and `classId: 5`/`/classes/5` with fixture values. |
| `frontend/tests/e2e/zz-next-modules.spec.ts` | Replace `/teachers/1` with the fixture teacher; keep the absence assertions. |
| `frontend/tests/e2e/zz-operations.spec.ts` | Replace `teacherId: 1`, `teacher_id === 1`, and `/teachers/1` with fixture values. |

No application code, no homepage file, no lockfile, no HIDE or authorization file, and no frozen bundle file is in scope.

## 6. Not included in this plan (flagged for owner awareness)

- `frontend/src/views/ClassesSearch.jsx` line 37: `teacherId: t.id || c.teacher_id || 1` — an application-code fallback to a fixed ID. Not a test. Not in scope; owner may want to review it separately.
- Global agreement and club config changes in `remaining-flows` and `zz-operations` are restored in teardown. They are disposable-DB state only.

## 7. Verification plan (after approval)

1. Run the four specs against a disposable DB with the helper, saving real output.
2. Confirm no spec references a demo ID or demo name.
3. Confirm HIDE still hides an unapproved teacher (a dedicated check).
4. Run the broader internal-route suite if the browser runtime is authorized.

**Nothing in this plan has been run.** Passing results will exist only after a run.
