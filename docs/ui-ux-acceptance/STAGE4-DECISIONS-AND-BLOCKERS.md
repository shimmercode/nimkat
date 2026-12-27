# Stage 4 — product decisions, blockers, and data-model findings

These items need a human decision or an external resource. They are not silently changed in code.

## D-1 — OTP first-login role self-selection (security, HIGH)
- Evidence: `backend/src/modules/auth/index.js` `POST /api/auth/otp/verify` creates a new user with the role from the request body when it is `student`, `teacher`, or `parent`. The login screen exposes that toggle (`frontend/src/views/Login.jsx`, role buttons). Role checks are `requireRole` on `users.role` only.
- Impact: any visitor can create a `teacher` account and reach the teacher panel. Most teacher write endpoints also check an approved `teacher_accounts` row, but this is per-endpoint and not uniform. `POST /api/club/academic` checks session ownership. Teacher-role-only endpoints without a profile check were not fully enumerated in this stage.
- Options: (a) always create `student`, and promote to teacher/parent only through the onboarding or admin approval path. This changes the teacher sign-up entry point. (b) Keep self-selection, and add a uniform approval check to every teacher and parent endpoint. Recommendation: (a).
- Status: BLOCKED — requires product decision. No code changed.

## D-2 — Hard-coded login-page statistics (fabricated figures, MEDIUM)
- Evidence: `frontend/src/views/Login.jsx` shows `۱۲٬۴۰۰ شاگرد فعال`, `۳۵۰ استاد تأییدشده`, and a rating. The reference PDF shows the same values.
- Impact: unverified public claims shown on the sign-in page.
- Options: remove them, or source them from a real aggregate endpoint. Confirm whether the owner wants the values as marketing copy.
- Status: BLOCKED — owner must confirm. No code changed.

## D-3 — Seeded sample data in production databases (MEDIUM)
- Evidence: `backend/src/db.js` seeds teachers, classes, and the `reviews` table with named sample authors (for example, a seeded review by a named student) when the `teachers` table is empty (`count === 0`). The public teacher page reads these sample reviews.
- Impact: a fresh database shows sample reviews and teachers as if real. Existing live data is not known from this repository.
- Action needed: decide whether the seed is design-only (dev/test) and must be disabled in production. No live database was touched.
- Status: BLOCKED — requires the owner's data decision and a production data audit. No data changed.

## D-4 — Teacher review reply (product gap, data model)
- Current state: `POST /api/teacher/reviews/:id/reply` updates `reviews.replied/reply` in the legacy table. That table holds the seeded sample rows. Real published reviews come from `survey_publications` joined to `loyalty_surveys` and `class_occurrences`, filtered by `consent = 1` and `status = 'published'`.
- Consequence: the existing endpoint cannot reply to a real published review. It can change the reply text on sample rows that appear publicly, provided the teacher ownership check passes. This is a data-integrity issue.
- Proposal (not implemented):
  1. Eligible reviews: published (`survey_publications.status='published'`, `consent=1`) survey rows whose occurrence belongs to the teacher (`class_occurrences.teacher_id` = teacher's approved `teacher_id`).
  2. Storage: new additive table `teacher_review_replies(survey_id PRIMARY KEY, teacher_id, teacher_uid, text, status, created_at, updated_at)`, created with `CREATE TABLE IF NOT EXISTS`. No change to `reviews`, no destructive migration.
  3. Ownership: server-side lookup of the approved teacher for the caller on every write. 403 for a review of another teacher. 404 for an unpublished or withdrawn review.
  4. Rules: text 1–1000 characters. One reply per review (409 on second). Withdrawal of the review hides the reply.
  5. Listing: `GET /api/teacher/reviews/replyable` returns only eligible rows, with no reviewer identity beyond the existing alias.
  6. Deprecate `/api/teacher/reviews/:id/reply` after the new path ships.
- Decisions needed: (a) auto-publish replies or require admin moderation, (b) reply edit window, (c) whether students are notified, (d) approval to add the migration.
- Status: BLOCKED — product decision and migration approval required.

## D-5 — Course-request review queue (functional gap)
- Evidence: `course_requests` is written by `POST /api/teacher/course-requests`. No admin route or view reads it (`grep -rn course_requests backend/src` finds only the table definition and the insert).
- Impact: a teacher's "submit for review" sends the request to a status of `pending` that no one reviews. This is a FAIL for the `/teacher` journey.
- Status: FAIL — requires an admin review surface (product scope decision).

## D-6 — Chat attachments (scope note)
- Chat has no upload path. Attachments are links to existing learning materials that the sender may access, embedded in the message text. Downloads are authorized per recipient, and materials are malware-scanned before publication.
- Decision needed only if the owner wants direct chat file uploads. That would need a scanner gate, size limits, and storage design.

## D-7 — Game / NGL screens (absent)
- No game, NGL, or game-league code exists in the source. The task references to preserving NGL behaviour cannot be verified because the feature is absent. Status: N/A. Owner to confirm whether this module was intended for this repository.

## B-1 — Browser visual QA (environment blocker)
- Chromium is not available in this sandbox. No screenshot of the running application exists for any route. All visual comparisons are static against the PDF renders. Status: BLOCKED.

## B-2 — Parent, admin, editor runtime verification
- Static contract match only. Status: BLOCKED for each route until browser or contract tests exist.
