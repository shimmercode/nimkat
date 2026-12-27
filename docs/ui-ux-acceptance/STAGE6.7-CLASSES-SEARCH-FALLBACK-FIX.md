# Stage 6.7 Final Closure — ClassesSearch Teacher Fallback Fix

**Result: PASS (unit and source level). Not browser-verified.**

## Problem (confirmed)

- `classes.teacher_id` is nullable (`backend/src/db.js`), and `PRAGMA foreign_keys` is not enforced.
- `frontend/src/views/ClassesSearch.jsx` mapped a class with no valid teacher id to teacher **1** (`teacherId: t.id || c.teacher_id || 1`).
- Four profile links also used `|| 1`: `c.teacherId || 1` (teacher name link, private-class profile button, group-class profile button) and `s.id || 1` (suggested-teacher profile link).
- Effect: an orphaned class could present demo teacher 1 as its teacher, with a link to that profile.

The earlier note that the fallback was "unreachable" was wrong and is corrected here.

## Change

| File | Change |
|---|---|
| `frontend/src/utils/teacher-link.js` (new) | `publicTeacherId(value)`: returns a positive safe integer (number, or digit string) or `null`. No default. |
| `frontend/src/views/ClassesSearch.jsx` | `mapApiClass` is now exported; `teacherId = publicTeacherId(t.id) ?? publicTeacherId(c.teacher_id)` (no `|| 1`). The teacher name becomes a plain span when there is no valid id; the private-class and group-class profile buttons and the suggested-teacher profile link render only with a valid id. |
| `frontend/tests/unit/classes-teacher-fallback.test.ts` (new, 10 tests) | Covers valid ids, `teacher_id = null`, missing teacher data, invalid ids (0, −1, `'abc'`, 1.5), no invented identity fields, and source guards (no `|| 1` teacher defaults; every `/teachers/` link gated). |

Unchanged on purpose:
- Data and database: no change.
- Class list behaviour: classes are still shown; they are not removed for lacking a teacher.
- API contract: unchanged.
- Hidden or unapproved teachers: the server already filters them out of `/api/classes` (`server.js`); the frontend does not add identity or links for an unattributed class.
- The unrelated pagination `|| 1` (page number default) is not a teacher fallback and was left as is.

## Evidence

| Check | Result | Log |
|---|---|---|
| Vitest, new file | 10/10 pass | run inside full Vitest |
| Vitest, all | 45/45 pass in 9 files (previously 35 in 8) | `regression/14-vitest.log`, exit 0 |
| TypeScript app | exit 0 | `regression/12-tsc-app.log` |
| Frontend production build | exit 0 | `regression/15-frontend-build.log` |

## Honest limits

- The unit tests check the mapping function and the source text. They do not render the page in a browser; that is blocked (see `STAGE6.7-BROWSER-INSTALLATION-RESULT.md`).
- A mutation check (reinstating `|| 1` and confirming the tests fail) was **not executed** in this stage. The `null → 1` case is rejected by the mapping assertions, and the source guards reject the old text, but this is reasoning from the code, not a demonstrated failure. Recorded as not-run.
- Layout of the `span` vs `Link` teacher name is not visually verified.

## Owner note

Removing the fallback changes what a teacherless class card shows (name becomes plain text, no profile button). This is the safe behaviour required by the directive. No product decision beyond that was made.
