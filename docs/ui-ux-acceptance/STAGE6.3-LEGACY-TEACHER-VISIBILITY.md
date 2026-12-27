# STAGE 6.3 — Legacy teacher visibility

Labels: **implemented** · **automated-test verified** · **runtime verified** · **browser verified** · **static inspection** · **blocked** · **not run** · **owner decision required**

## 1. Rule in force

A teacher profile is **publicly visible** only if:
1. it is not demo-flagged (`record_flags.demo_hidden`, set only when id AND exact seeded name match), and
2. it has no linked `teacher_accounts` row whose status is not `approved`.

Single source of truth: `hiddenTeacherIds(db)` in `backend/src/legacy-data-migration.js`. Every public surface below calls it.

**Unlinked profiles** (no `teacher_accounts` row) are **not** hidden by the rule above. This is the open owner decision (section 4). The consistency test (test 6 below) only requires that such a profile is treated the same way on every surface.

## 2. Public surface inventory

| # | Surface (method, route, source) | Before 6.3 | Status after 6.3 | Evidence |
|---|---|---|---|---|
| 1 | `GET /api/teachers` (`server.js`) | filtered | filtered | automated-test verified: `stage6-3-teacher-visibility` test 2; runtime verified (live process, dev DB: `teachers listed: []`) |
| 2 | `GET /api/teachers/:id` (`server.js`) | 404 for hidden | 404 for hidden | automated-test verified: test 1; runtime verified (`/teachers/1` 404, `/teachers/50` 404 on dev DB) |
| 3 | `GET /api/teachers/:id/reviews` (`education/reviews.js`) | 404 for hidden | 404 for hidden | automated-test verified: test 3 |
| 4 | `GET /api/teachers/:id/availability` (`education/availability.js`) | 404 for hidden | 404 for hidden | automated-test verified: test 3 |
| 5 | `GET /api/classes` incl. embedded teacher cards and `suggested` (`server.js`) | filtered | filtered | automated-test verified: test 4 |
| 6 | `GET /api/classes/:id` (`server.js`) | 404 for hidden | 404 for hidden | automated-test verified: test 4 |
| 7 | `GET /api/classes/:id/schedule` (`scheduling/index.js`) | **LEAKED** (only approved-account join; demo teacher with an approved account exposed occurrences) | **FIXED**: 404 for hidden | automated-test verified: test 5; mutation (check removed) → test fails |
| 8 | `POST /api/bookings/quote` and `POST /api/bookings` (`payments/index.js` `quote()`) | **LEAKED** by id (demo teacher with an approved account was quotable and bookable) | **FIXED**: 404 for hidden, no booking row | automated-test verified: `stage6-3-booking-visibility` tests 1–2; mutation (check removed) → test fails at quote |
| 9 | Teacher detail embedded data (`reviews`, `questions`, `groupClasses`) | gated by #2 | gated by #2 | static inspection (`server.js` teacher detail returns 404 before embedding) |
| 10 | Blog, club catalog | no teacher data | no teacher data | static inspection (`blog/index.js`, `club/index.js`) |
| 11 | Frontend `views/ClassesSearch.jsx` fallback list (3 hard-coded teachers with fabricated ratings, shown when API `suggested` is empty) | **LEAKED** | **FIXED** (fallback removed; only API teachers render) | build verified; tsc verified; vitest verified (no unit test renders this list). Live check: `/classes` contains no demo teacher data except a search placeholder string |
| 12 | Frontend `views/ClassDetail.jsx`, `views/TeacherProfile.jsx`, `ClassesSearch.jsx` name fallback `'سارا محمدی'` (demo name) | shown when data missing | **FIXED** (neutral `'مدرس'`); ClassDetail link no longer falls back to demo id 1 | build verified; static inspection |
| 13 | Frontend `views/Home.jsx` `TOP_TEACHERS` (static: demo teachers 1–2 with ratings 4.9 / 4.95) | **rendered in server HTML of `/`** | **OPEN — owner decision** (see section 5) | runtime verified over HTTP: `/` contains `سارا محمدی` in SSR markup |
| 14 | Frontend `blocks/home-blocks-1.jsx` teacher cards (`href: /teachers/1`, `/teachers/2`, static ratings) | static | **OPEN — owner decision**. Its links now 404 (broken public links) | static inspection; the 404 behaviour of `/teachers/1` is runtime verified |
| 15 | Frontend `layouts/PanelLayout.jsx` sidebar identity for a signed-out visitor on the teacher path (`'سارا محمدی'`) | pre-auth only | **OPEN, low** — Main-owned file, not changed | static inspection (`profile = user ? … : defaultProfile`) |

Consistency test (`stage6-3-teacher-visibility` test 6): an unlinked real profile must be either visible or hidden on detail, listing, class detail and schedule together. It passes with the current policy (visible everywhere).

## 3. Tests added in Stage 6.3

- `backend/tests/stage6-3-teacher-visibility.test.js` (6): direct access, listing, reviews/availability, class detail and listing, indirect schedule exposure (the gap found and fixed), unlinked consistency. Fixture: approved 50, pending 51, rejected 52, unlinked 53, demo teacher 1 with an approved account.
- `backend/tests/stage6-3-booking-visibility.test.js` (2): quote and booking by class id refused for a demo teacher with an approved account and for a pending teacher; approved control still quotable. Booking uses a real OTP student session.

Before/after evidence: the schedule and booking tests fail on the pre-fix code (mutation runs recorded in `STAGE6.3-TEST-REGRESSION.md`).

## 4. Unlinked legacy profiles — read-only inventory (OWNER DECISION REQUIRED)

Tool: `backend/scripts/teacher-visibility-inventory.js` (read-only: `readonly` plus `query_only`; hash of the database file unchanged after the run, verified). Output: `/tmp/s63/inventory.json`.

Run on a **disposable development database** (seed plus scenario rows). **Not run on production** (no production access).

| Category | Count in disposable DB | Notes |
|---|---|---|
| Profiles with no application (unlinked) | 8 | 7 are the seeded demo teachers 1–7 (already hidden by the demo flag). 1 real unlinked profile (id 60) with 1 class and 1 review |
| Pending application | 1 | id 61 |
| Rejected application | 1 | id 62 |
| Approved application linked to a profile | 0 | the dev seed links no approved account to a profile |
| Inconsistent: application pointing to a missing profile | 1 | user 960 → teacher 63 (no profile) |
| Teacher-role users with no application | 2 | user 2 (seed), user 963 |
| Multiple applications per profile | 0 | `teacher_accounts.teacher_id` is UNIQUE |

Real-data counts are **unknown**. The owner must run the script on a copy of the production database (copy the database together with its `-wal` and `-shm` files, or use the SQLite backup API; a plain copy of the main file alone misses recent rows, which I hit during this stage).

**Proposed policy (not implemented):** hide unlinked profiles from all public surfaces until verified.
- Implementation plan (non-destructive): extend `hiddenTeacherIds` with `SELECT id FROM teachers WHERE id NOT IN (SELECT teacher_id FROM teacher_accounts WHERE teacher_id IS NOT NULL)`. It is read-time only, so no row is written, nothing is deleted, and it is reversed by removing the clause. All surfaces above already call this function, so one change covers them all. The quote and booking gate in #8 uses the same function.
- Impact: classes of unlinked teachers disappear from listings and cannot be quoted or booked. Existing bookings, settlements and reviews stay in the database and are not read through this gate. Refund and payout paths do not call `hiddenTeacherIds`.
- Owner must confirm before implementation. Until then the verdict is **owner decision required**.

## 5. Owner decisions required

1. **Unlinked legacy profiles:** hide until verified (proposed) or keep visible.
2. **Homepage static teacher content (#13, #14):** remove, or replace with API data. Today the homepage shows demo teachers with fabricated ratings, and two of its links now point to hidden profiles (404).
3. **Signed-out sidebar identity (#15):** low severity; confirm whether to replace the fallback name with a neutral label (Main-owned `PanelLayout.jsx`).

## 6. Caveat on earlier reports

Stage 6.2 said demo teachers were hidden "from all public surfaces". That was **not** true before this stage: the schedule, booking and frontend fallback surfaces (#7, #8, #11, #12) leaked, and the homepage (#13) still does. Items #7, #8, #11, #12 are fixed here. #13 and #14 remain open.
