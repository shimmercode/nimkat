# Role-Based UI Audit

Method: static code reading of route files, views, layouts, nav, and API calls (no browser). [CODE]

## Shared shell
- Student/teacher/parent: `app/(x)/layout` = `PageAccess` + `PanelLayout` (role inferred from path). [CODE]
- Admin: NEW `app/(admin)/admin/layout.tsx` = `PageAccess role=admin` + `PanelLayout variant=admin`. Before this session admin pages had no shell. [CODE]
- Editor: `/editor/*` is outside `/admin`, so `editor/home` wraps itself. `/editor/[slug]` still has no PageAccess; `Editor.jsx` self-checks `user.role` and the server enforces `requireRole('admin')`. Not changed. [CODE]
- `PanelLayout` nav is role-specific (STUDENT_NAV, TEACHER_NAV, PARENT_NAV, ADMIN_NAV). Hiding links is UX only; each API route calls `requireRole` server-side. [CODE]

## Per role
### Student
- Strengths: real `/api/panel/overview`, `/api/materials/mine`; Family view shows scope-limited data with consent copy. [CODE]
- Defects: StudentHome has hardcoded NOTIFS/UPCOMING/CHARTS/FILES and mock defaults (balance 120000, clubCoins 1120) — presented as real. **FAIL** (not fixed; requires replacing with API data or empty states).
- Dead link `/panel/support` → fixed by new page.
- `Dashboard.jsx` (622 lines) is dead code; no route imports it. Not deleted (preservation rule).

### Teacher
- TeacherHome: hardcoded TODAY schedule, REVIEWS, SETTLEMENTS, and course-request defaults. **FAIL**.
- Nav: `/teacher/classes`, `/teacher/teaching` repointed; `/teacher/reviews` removed (no page; backend `POST /api/teacher/reviews/:id/reply` exists — feature gap).
- `/teacher#tip` anchor kept (same page).

### Parent
- Parent home is `Family.jsx` (parent mode): accept invite, view scope-limited student data, revoke. Copy states consent boundaries. [CODE]
- Nav entries for finance/friendly/shop had no pages → removed. Parent-scoped finance/shop UI is not built; owner decision needed.
- Parent support now real page.

### Admin
- Admin nav links verified to match existing route files except `/admin/refunds` and `/editor/home`, which are now created. [CODE]
- New refunds review: list + review modal; note ≥10 characters; server enforces eligibility and ledger rules. [CODE of client; server verified earlier]
- Admin pages previously standalone; now inside shell. Individual page layouts unchanged.

### Editor
- EditorHome lists `editablePages` joined with `/api/pages`; links to `/editor/[slug]`. Publishing/versioning remains in the existing Editor page.

## Cross-role checks performed (static)
- No new client-only permission was introduced. [CODE]
- New pages call only role-appropriate endpoints (`/support/*` for all roles; `/admin/refunds*` and `/pages` for admin). [CODE]
- Support endpoints are scoped by `req.user.id` in the backend. [CODE]
- No sensitive financial data was added to new pages beyond what the admin API returns. [CODE]

---
## Stage 3 — Teacher (`/teacher`) audit result
- Hardcoded data removed: schedule, KPIs, reviews, settlements, bank identifier, level ladder, default course-request values, greeting name.
- Endpoints now used (all exist in backend, role-protected):
  - `GET /api/panel/overview` (requireRole via auth; returns the teacher's `upcoming` occurrences)
  - `GET /api/teacher/application` (requireRole('teacher'); returns `teacher_accounts` row incl. `teacher_id`, `status`)
  - `GET /api/earnings` (auth; teacher balance and own `session_earnings`)
  - `GET /api/teachers/:teacherId/reviews` (public, no-store; published reviews only)
  - `POST /api/teacher/course-requests` (requireRole('teacher'))
  - `POST /api/classroom/:occurrenceId/join` (auth; server enforces participant and 15-minute window)
- Remaining teacher nested routes NOT audited in stage 3: /teacher/application, /teacher/calendar, /teacher/chat, /teacher/club, /teacher/earnings, /teacher/files, /teacher/finance, /teacher/support (see INTERNAL-ROUTE-INVENTORY.md). Attendance, assignments, assessments, and student-management screens: NO route exists in the app (documented as absent, not invented).
- Parent, admin, editor: NOT re-audited in stage 3.


---
## Stage 4 — role audit (all five roles)

| Role | Routes | Contract PASS | Confirmed issues found this stage | Status of fixes |
|---|---|---|---|---|
| Student | 16 | 4 (`/panel`, `/panel/finance`, `/panel/earnings`, `/panel/chat`) | Hard-coded nav badges (`۲`, `۵`) | FIXED (IMP-16). Phone number in overview profile payload | FIXED (IMP-19) |
| Teacher | 9 | 3 (`/teacher`, `/teacher/earnings`, `/teacher/chat`) | Hard-coded nav badge (`۱۲`); settlement rows exposed `affiliate_uid` of another user; course request accepted empty or oversized input | FIXED (IMP-16, IMP-17, IMP-18). `/teacher` FAIL: submitted course requests have no admin review queue |
| Parent | 3 | 0 (STATIC only) | Parent role is self-selectable at OTP sign-up (decision required, see STAGE4-DECISIONS-AND-BLOCKERS.md). Material access checks `parent_links` scope `files` and active link (verified in source) | Decision open |
| Admin | 12 | 1 (`/admin/chat`) | None confirmed. Admin-only room creation and moderation verified in code and tests | No change |
| Editor | 2 | 0 (`/editor/[slug]` BLOCKED: persistence not verified; `/editor/home` STATIC) | Editor option lists are UI configuration, not data (`editor/Inspector.jsx`) | No change |

Role boundary checks (automated, stage-4 test 10 and test 11):
- Students receive 403 on `/api/teacher/application`, `/api/panel/teacher`, `/api/teacher/course-requests`, and `/api/admin/chat/rooms`.
- Anonymous callers receive 401 on `/api/wallet`, `/api/panel/overview`, `/api/earnings`.
- Non-members receive 404 on private group reads and writes.
- Affiliates see only affiliate fields of a settlement (no `teacher_rial`); teachers see no `affiliate_uid`.

Not verified at runtime: any UI rendering or interactive behaviour of the 42 routes.
