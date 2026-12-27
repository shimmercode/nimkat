# STAGE 6.7 — Fixture ID and Frontend Fallback Review

## 1. Fixed fixture IDs 9101 / 9102
**Finding (before):** the Stage 6.7 fixture used fixed IDs 9101 (teacher and class) and 9102 (second unapproved fixture). The fixture refused if those IDs were occupied by different records.

**Technical necessity:** not necessary. No code path requires a specific ID. The only consumers were the fixture module and its test file.

**Action (implemented, tested-passed):**
- `createNonDemoFixture` now uses SQLite-generated IDs (the INTEGER PRIMARY KEY is omitted from the INSERT).
- The Playwright helper receives the generated IDs from the CLI and passes them to tests at run time.
- `grep` for `9101|9102` in `backend/src`, `backend/tests`, `frontend/src`, `frontend/tests`: **no matches**.

**Collision and order analysis:**
- Generated IDs are `max(id)+1` within the disposable DB. They never collide with seeds 1–7 (teachers) or 1–5 (classes) because the test confirms the new IDs did not exist before creation.
- Each spec creates its own rows, so no test depends on another test's ID.
- IDs are never assumed to exist in a shared, development or production database: the CLI works only on a guarded disposable directory.

**Observed generated values (live probes, disposable DB):** teacher 8 / class 6 for the first fixture; 9 / 7 for the next. Values depend on DB state and are never hard-coded.

## 2. `frontend/src/views/ClassesSearch.jsx` line 37: `teacherId: t.id || c.teacher_id || 1`
**Behavior analysis:**
- Used by `mapApiClass` to build links `/teachers/${teacherId}` (lines ~1100, 1196, 1204). These are navigation links, not booking or quote calls.
- The value can fall through to `1` only if both `t.id` and `c.teacher_id` are falsy.
- `c.teacher_id` is `INTEGER` in the schema. The **only** `INSERT INTO classes` in the codebase is the seed in `backend/src/db.js` (line ~295), and every seeded class has a `teacher_id`. No runtime route creates a class.
- `/api/classes` filters out hidden teachers (`hiddenTeacherIds`), so classes shown to users always have visible, approved teachers (ID is not 1 unless teacher 1 is approved).

**Could it cause hidden or demo content, a wrong booking, or a wrong quote?**
- Hidden content: no. A link to `/teachers/1` for a hidden teacher returns 404 (verified in the live HTTP smoke: `/teachers/1` → 404).
- Booking or quote: no. The fallback only affects the teacher link; the quote and booking guards use the class ID and are unaffected (tests 4–6 of the fixture file).
- Latent risk: if a teacher-less class ever existed and teacher ID 1 were later approved as a different person, that class's link would point to teacher 1's profile. This requires two conditions that the codebase does not produce today.

**Decision: leave unchanged (inspected-only).** It is harmless for current data and creates no unsafe behavior. A correction (for example, rendering no link when no teacher is known) would change UI behavior outside this stage's scope. Owner awareness is recorded in the owner-decisions report.

## Status
| Item | Status |
|---|---|
| Fixed IDs removed from fixture and tests | implemented · tested-passed (backend 294/294; grep clean) |
| `ClassesSearch` fallback | inspected-only · unchanged (unreachable for current data; no hidden or booking impact) |
