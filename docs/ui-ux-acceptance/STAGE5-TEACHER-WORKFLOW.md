# STAGE 5 — Teacher Course-Request Workflow

Status: **IMPLEMENTED (backend) AND TESTED (5/5); frontend workflow NOT VERIFIED (browser BLOCKED); teacher-facing decision display NOT WIRED in UI.**

## Flow and status
| Step | Result | Evidence |
|---|---|---|
| Teacher submits | `POST /api/teacher/course-requests` (teacher role + approved linked profile; server-side validation from Stage 4). Stored with `teacher_id`, `status` (`pending` or `draft`), `created_at`. | stage4 test (validation, approved-profile requirement); stage5 test "submit stored with ownership and timestamp" |
| Teacher lists own requests | **NEW** `GET /api/teacher/course-requests` returns only rows where `teacher_id` equals the caller's linked profile, incl. `status`, `reviewed_at`, `review_note`. | stage5 tests (ownership, decision visible) |
| Admin lists pending | **NEW** `GET /api/admin/course-requests?status=pending` (default pending; allowed statuses `pending|approved|rejected|draft`, else 400). Includes linked teacher profile name and `reviewed_by`. | stage5 test "admin queue…" |
| Admin inspects | **NEW** `GET /api/admin/course-requests/:id` (404 for unknown or invalid ids). | stage5 test |
| Admin approves or rejects | **NEW** `POST /api/admin/course-requests/:id/review` body `{status:'approved'|'rejected', note}`. Rejection needs note ≥10 chars. Transition is guarded: `UPDATE … WHERE id=? AND status='pending'`; a second decision returns 409. Audited as `course_request.review`. | stage5 tests (reject, approve, 409 on re-review, audit row count 1) |
| Reviewer and status persisted | `status`, `reviewed_by` (admin user id), `reviewed_at` (ISO time), `review_note` stored on the row. | stage5 test asserts stored values |
| Teacher sees decision | Teacher list returns `status`, `reviewed_at`, `review_note`. **Teacher UI does not display it yet.** | backend test only |
| Unauthorized access | Another teacher: cannot see row in list, gets 403 on admin inspect and review. Owner teacher: 403 on admin inspect and approve own request. Student: 403 on admin and teacher routes. No route lets a teacher edit an existing row. | stage5 tests |

## Migration (additive, idempotent)
`backend/src/db.js` (before the Stage 3 pages migration):
```
ALTER TABLE course_requests ADD COLUMN reviewed_by INTEGER;
ALTER TABLE course_requests ADD COLUMN reviewed_at TEXT;
ALTER TABLE course_requests ADD COLUMN review_note TEXT;
```
Each runs only if the column is absent (`PRAGMA table_info`). No backfill. Existing rows keep their data; new columns are NULL for existing rows. Verified by a test that a draft row has NULL reviewer fields. No destructive change.

## Files changed for this workflow
- `backend/src/db.js` — migration block above.
- `backend/src/server.js` — helper constant `COURSE_REQUEST_COLUMNS`, routes: GET teacher list, GET admin list, GET admin inspect, POST admin review. Existing POST submit route unchanged.
- `backend/tests/stage5-course-requests.test.js` — 5 tests (new).

## Not done (documented gaps)
1. **Admin UI for the queue** is not built. No frontend page lists or reviews course requests. The admin workflow is API-only at present.
2. **Teacher UI** (`TeacherHome.jsx` course-request area) does not yet call `GET /api/teacher/course-requests`, so the teacher cannot see the decision in the app. Stage 4 recorded `/teacher` as FAIL for this reason, and that remains.
3. Notifications to the teacher on decision are not implemented (no notification write).
4. Whether a course request should create a real class or listing after approval is a **product decision**. Nothing is created automatically.

## Test results
`node --test tests/stage5-course-requests.test.js`: **5/5 pass**. Included in full backend suite: 148/148.
