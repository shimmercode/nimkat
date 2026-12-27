# Stage 6.7 Continuation — Fixture ID 9101/9102 and ClassesSearch Fallback Review

## 1. Fixture IDs 9101 / 9102

- Earlier Stage 6.7 work used fixed IDs 9101 and 9102 for the fixture. They are **superseded**.
- Search of `backend/src`, `backend/tests`, `frontend/src`, `frontend/tests` for `9101` and `9102`: **0 matches**.
- Search of the four migrated specs for demo IDs (`teacherId: 1–7`, `/teachers/1–7`, `/classes/1–7`): **0 matches**.
- Fixture IDs are now SQLite-generated. Tests read them from the fixture object (`fx.teacherId`, `fx.classId`, `appProfile`).
- Classification: **implemented** (migration), **inspected-only** (grep), **not-run** (in-browser).

## 2. `frontend/src/views/ClassesSearch.jsx` line 37 fallback

Code:

```
teacherId: t.id || c.teacher_id || 1,
```

Findings:

- `t` is `c.teacher` (joined teacher object) and `c.teacher_id` is the column on `classes`.
- The `classes.teacher_id` column is **nullable** in `backend/src/db.js` (line 40 area). This **corrects** an earlier note that said the fallback is unreachable. It is reachable for a class row with `teacher_id` NULL and no joined teacher object.
- `PRAGMA foreign_keys` is not enforced, so orphaned rows can exist.
- Effect if reached: the card links to demo teacher 1, which is a hardcoded demo ID in product UI. This could present the wrong teacher.

Decision in this stage: **not changed.** The directive asked for a review, not a product change, and the fallback is a frontend source change that no owner approved. No ledger, role, or security behaviour depends on it.

Recommended follow-up (owner decision, not made here): remove the `|| 1` fallback so that a class without a teacher is either excluded or shown without a teacher link; and add a data check for `classes.teacher_id IS NULL`. Any such change requires its own tests.

## 3. Other review points

- `PublicTeacherReviews.jsx`: the heading renders unconditionally. The approved fixture's control test asserts the honest review disclaimer. The disclaimer test was not run in a browser (see browser results).
- `TeachingAdmin.jsx`: profile select `aria-label="پروفایل مدرس"`. Used by the migrated specs; not run in browser.

## Classification

| Item | Class |
|---|---|
| 9101/9102 removal | Implemented; inspected (grep) |
| Demo-ID absence in migrated specs | Inspected |
| ClassesSearch fallback reachability | Inspected; claim corrected |
| ClassesSearch fallback change | Not changed (owner decision needed) |
| Browser checks of the UI points above | Not-run (blocked) |
