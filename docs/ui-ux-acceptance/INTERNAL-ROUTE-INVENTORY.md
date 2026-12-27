# Internal Route Inventory — Nimkat (branch arena/6dad5e75-nimkat, base 4901124)

Source: `frontend/src/app/**/page.tsx` (App Router). Status vocabulary: PASS / FAIL / BLOCKED / N/A.
- **Build-verified** = `next build` succeeds and `next start` returns HTTP 200. Does NOT mean functional acceptance.
- **Browser-verified** = none in this session (Chromium not installable; see RESPONSIVE-ACCESSIBILITY-REPORT.md).

Legend for "Current state": NEW = created this session; SHELL = gets shared admin shell this session; EXISTING = unchanged.

## Student (`/panel/*`, layout: PageAccess + PanelLayout)
| # | Route | View | Purpose | State | Status | Required work / note |
|---|---|---|---|---|---|---|
| 1 | /panel | StudentHome.jsx | Dashboard | EXISTING | FAIL | Contains hardcoded mock arrays (NOTIFS, UPCOMING, CHARTS, FILES) and mock defaults (balance 120000, clubCoins 1120). Must be replaced with real data or honest empty states. |
| 2 | /panel/calendar | Calendar.jsx | Classes calendar | EXISTING | BLOCKED | Not reviewed in browser; not redesigned. |
| 3 | /panel/chat | Chat.jsx | Chat (nim-chat) | EXISTING | BLOCKED | Not reviewed. |
| 4 | /panel/club | PublishedPage→Club | Club/loyalty | EXISTING | BLOCKED | Not reviewed; server-authoritative rewards untouched. |
| 5 | /panel/earnings | Commerce.Earnings | Earnings (student view) | EXISTING | BLOCKED | Not reviewed. |
| 6 | /panel/exams | Exams.jsx | Exams (marked "soon") | EXISTING | BLOCKED | Not reviewed. |
| 7 | /panel/family | Family.jsx | Family access grants | EXISTING | BLOCKED | Not reviewed; uses inline styles (not kit). |
| 8 | /panel/files | Materials.jsx | Materials | EXISTING | BLOCKED | Not reviewed. |
| 9 | /panel/finance | Finance.jsx | Wallet/finance | EXISTING | BLOCKED | Not reviewed; sensitive — no-store preserved server-side. |
| 10 | /panel/friendly | Commerce.Friendly | Friendly reservations | EXISTING | BLOCKED | Not reviewed. |
| 11 | /panel/notifications | Notifications.jsx | Notifications | EXISTING | BLOCKED | Not reviewed. |
| 12 | /panel/profile | ProfileSettings.jsx | Profile | EXISTING | BLOCKED | Not reviewed. |
| 13 | /panel/reports | AcademicReport.jsx | Academic report | EXISTING | BLOCKED | Not reviewed. |
| 14 | /panel/reviews | ReviewPublications | Survey publication consent | EXISTING | BLOCKED | Not reviewed. |
| 15 | /panel/shop | Commerce.Shop | Shop | EXISTING | BLOCKED | Not reviewed. |
| 16 | /panel/support | views/panel/Support.jsx | Support threads | **NEW** | BLOCKED | Implemented on real `/api/support/*`; build + HTTP 200 verified; browser/functional test pending. |

## Teacher (`/teacher/*`, layout: PageAccess + PanelLayout)
| # | Route | View | State | Status | Note |
|---|---|---|---|---|---|
| 17 | /teacher | TeacherHome.jsx | EXISTING | FAIL | Hardcoded TODAY schedule, REVIEWS, SETTLEMENTS arrays and a fixed course-request form default; not real data. |
| 18 | /teacher/application | TeacherApplication | EXISTING | BLOCKED | Not reviewed. |
| 19 | /teacher/calendar | Calendar.jsx | EXISTING | BLOCKED | Not reviewed. |
| 20 | /teacher/chat | Chat.jsx | EXISTING | BLOCKED | Not reviewed. |
| 21 | /teacher/club | PublishedPage club | EXISTING | BLOCKED | Not reviewed. |
| 22 | /teacher/earnings | Commerce.Earnings | EXISTING | BLOCKED | Not reviewed; money-sensitive. |
| 23 | /teacher/files | Materials.jsx | EXISTING | BLOCKED | Not reviewed. |
| 24 | /teacher/finance | Finance.jsx | EXISTING | BLOCKED | Not reviewed. |
| 25 | /teacher/support | Support.jsx | **NEW** | BLOCKED | As #16. |
| — | (nav) /teacher/classes, /teacher/reviews, /teacher/teaching | — | REMOVED from nav | FAIL | Had no page files. Nav now points classes → /teacher and profile → /teacher/application. Teacher reviews reply UI (`POST /api/teacher/reviews/:id/reply` exists in backend) has NO page — missing feature. |

## Parent (`/parent/*`, layout: PageAccess + PanelLayout)
| # | Route | View | State | Status | Note |
|---|---|---|---|---|---|
| 26 | /parent | Family.jsx (parent mode) | EXISTING | BLOCKED | Not reviewed. Consent/scope UI present in code. |
| 27 | /parent/files | Materials.jsx | EXISTING | BLOCKED | Not reviewed. |
| 28 | /parent/support | Support.jsx | **NEW** | BLOCKED | As #16. |
| — | (nav) /parent/finance, /parent/friendly, /parent/shop | — | REMOVED from nav | FAIL | No pages. Backend APIs exist (`/api/finance/mine`, `/api/friendly`, `/api/shop/*`) but no parent-scoped UI; parent-facing finance/shop is not implemented. Owner decision needed on whether parents should see these at all. |

## Admin (`/admin/*`, layout: NEW `app/(admin)/admin/layout.tsx` = PageAccess + PanelLayout variant=admin)
| # | Route | View | State | Status | Note |
|---|---|---|---|---|---|
| 29 | /admin/analytics | Analytics.jsx | SHELL | BLOCKED | Previously standalone `<main class=container>`; now inside shell — visual check needed for double containers. |
| 30 | /admin/blog | BlogAdmin | SHELL | BLOCKED | |
| 31 | /admin/chat | ChatAdmin | SHELL | BLOCKED | |
| 32 | /admin/club | ClubAdmin | SHELL | BLOCKED | |
| 33 | /admin/earnings | Commerce.Earnings (admin) | SHELL | BLOCKED | Settlement/withdrawal review — money-sensitive. |
| 34 | /admin/finance | Finance (admin) | SHELL | BLOCKED | |
| 35 | /admin/integrations | Integrations.jsx | SHELL | BLOCKED | Secrets UI — not changed. |
| 36 | /admin/reviews | ReviewPublications (admin) | SHELL | BLOCKED | |
| 37 | /admin/shop | Commerce.Shop (admin) | SHELL | BLOCKED | |
| 38 | /admin/support | SupportAdmin | SHELL | BLOCKED | |
| 39 | /admin/teaching | TeachingAdmin | SHELL | BLOCKED | |
| 40 | /admin/refunds | views/RefundsAdmin.jsx | **NEW** | BLOCKED | Real `/api/admin/refunds` list + `/review` action with note ≥10 chars; ledger safety is server-side. Build + HTTP 200 verified only. |

## Editor
| # | Route | View | State | Status | Note |
|---|---|---|---|---|---|
| 41 | /editor/[slug] | Editor.jsx | EXISTING | BLOCKED | No PageAccess wrapper; Editor.jsx self-checks admin role and the server enforces `requireRole('admin')`. Page-builder UI not reviewed. |
| 42 | /editor/home | views/EditorHome.jsx | **NEW** | BLOCKED | Lists editable pages from `/api/pages` + static `editablePages`; wrapped in PageAccess(admin)+PanelLayout(admin) because it is outside `/admin`. Build + HTTP 200 only. |

## Auth (not counted as internal dashboard)
- /login — EXISTING, public auth entry. N/A for internal redesign.

## Totals (verified against the tables above)
- Discovered internal dashboard routes: **42** (16 student, 9 teacher, 3 parent, 12 admin, 2 editor).
- Created this session: **5** (#16 student support, #25 teacher support, #28 parent support, #40 admin refunds, #42 editor home).
- Shell change: **12** admin routes (#29–#40) now inside the shared admin shell; #42 wrapped manually. Build-verified only.
- PASS (functional, browser-verified): **0**.
- FAIL (defects confirmed in code): **2** — #1 student dashboard and #17 teacher dashboard (mock data). Four removed-nav feature gaps are listed separately (teacher reviews/teaching, parent finance/friendly/shop) and are not counted as routes because no route file existed.
- BLOCKED (not browser-verified and/or not reviewed in depth): **40**.
- N/A: **0** in the 42. `/login` is the public auth entry and is excluded from the internal count.

---
## Stage 3 status changes
- #17 /teacher: FAIL → PARTIAL — hardcoded data removed and real APIs connected; visual/browser verification BLOCKED; reply feature BLOCKED (no backend list).
- Routes #1 /panel: data fixes applied (see PDF-TO-IMPLEMENTATION-COMPARISON.md); still BLOCKED for browser verification.
- Other routes: unchanged in this stage (still BLOCKED). Parent, admin, editor not re-audited in this stage.


---
## Stage 4 — complete internal route inventory (source-derived)

Source of truth: every `page.tsx` under `frontend/src/app/(student|teacher|parent|admin)`. Scanner: `evidence/route-contract-scan.py` (output `evidence/route-contract-scan.json`). The scanner maps each page to its imported views and components, extracts `api()`/`fetch`/`EventSource` calls (including nested template literals), and matches them against the 197 backend route registrations.

Counts: **42 internal routes** — student 16, teacher 9, parent 3, admin 12, editor 2. Public routes are out of redesign scope and are excluded.

Status legend: **PASS** = automated stage-4 backend test covers the route's API contract. **PARTIAL** = only part of the contract is covered. **STATIC** = path-level match only. **BLOCKED** = cannot be verified (no browser runtime, or persistence not verified). **FAIL** = confirmed product gap. **N/A** = no such route in source.

Final status = BLOCKED for 41 routes because no route has browser/runtime visual verification (Chromium unavailable). FAIL for 1 route. No route is claimed as visually accepted.

| Route | Role | View(s) | API calls | Contract (static + stage-4 tests) | Visual / browser | Final status |
|---|---|---|---|---|---|---|
| `/admin/analytics` | admin | Analytics.jsx, PageAccess.jsx | 1 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/admin/blog` | admin | PageAccess.jsx, BlogAdmin.jsx | 3 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/admin/chat` | admin | ChatAdmin.jsx, PageAccess.jsx | 3 | PASS — stage-4 test 11: admin-only group creation, non-member denial | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/admin/club` | admin | ClubAdmin.jsx, PageAccess.jsx | 3 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/admin/earnings` | admin | SchedulePicker.jsx, PageAccess.jsx | 9 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/admin/finance` | admin | Finance.jsx, PageAccess.jsx | 5 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/admin/integrations` | admin | PageAccess.jsx, Integrations.jsx | 2 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/admin/refunds` | admin | StatCard.jsx, Button.jsx | 2 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/admin/reviews` | admin | PageAccess.jsx, PublicTeacherReviews.jsx | 3 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/admin/shop` | admin | PageAccess.jsx, SchedulePicker.jsx | 9 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/admin/support` | admin | SupportAssignment.jsx, icons.jsx | 5 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/admin/teaching` | admin | TeacherAgreementEditor.jsx, ScheduleTools.jsx | 5 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/editor/[slug]` | admin | — | 0 | BLOCKED — editor persistence path not verified at runtime | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/editor/home` | admin | EditorHome.jsx, StatCard.jsx | 2 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/parent/files` | parent | Materials.jsx | 4 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/parent` | parent | AcademicComparison.jsx, Family.jsx | 6 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/parent/support` | parent | StatCard.jsx, Button.jsx | 6 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/calendar` | student | Calendar.jsx, TechnicalCheck.jsx | 4 | STATIC — path match; classroom join covered by services.test.js | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/chat` | student | Chat.jsx, icons.jsx | 15 | PASS — stage-4 test 11: membership, phone privacy, idempotent send, admin-only groups | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/club` | student | icons.jsx, Club.jsx | 7 | STATIC — path match; league disabled by default (honest empty state) | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/earnings` | student | SchedulePicker.jsx, Commerce.jsx | 9 | PASS — stage-4 test 8: settlement shape, affiliate privacy | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/exams` | student | Exams.jsx, icons.jsx | 2 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/family` | student | AcademicComparison.jsx, Family.jsx | 6 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/files` | student | Materials.jsx | 4 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/finance` | student | Finance.jsx | 5 | PASS — stage-4 tests 1-3: wallet charge fail-closed, validation, idempotent replay | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/friendly` | student | SchedulePicker.jsx, Commerce.jsx | 9 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/notifications` | student | icons.jsx, Notifications.jsx | 4 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel` | student | StudentHome.jsx, TechnicalCheck.jsx | 6 | PASS — stage-4 tests 1-5: wallet fail-closed, validation, idempotency, overview, classroom join | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/profile` | student | ProfileSettings.jsx, icons.jsx | 1 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/reports` | student | AcademicReport.jsx, icons.jsx | 2 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/reviews` | student | PublicTeacherReviews.jsx, ReviewPublications.jsx | 3 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/shop` | student | SchedulePicker.jsx, Commerce.jsx | 9 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/panel/support` | student | StatCard.jsx, Button.jsx | 6 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/teacher/application` | teacher | TeacherApplication.jsx, ApplicationReview.jsx | 2 | PARTIAL — stage-4 test 10 covers the role gate only | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/teacher/calendar` | teacher | Calendar.jsx, TechnicalCheck.jsx | 4 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/teacher/chat` | teacher | icons.jsx, Chat.jsx | 15 | PASS — stage-4 test 11: chat membership and privacy | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/teacher/club` | teacher | icons.jsx, Club.jsx | 7 | STATIC — path match; league disabled by default (honest empty state) | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/teacher/earnings` | teacher | SchedulePicker.jsx, Commerce.jsx | 9 | PASS — stage-4 test 8: settlement shape, affiliate privacy | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/teacher/files` | teacher | Materials.jsx | 4 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/teacher/finance` | teacher | Finance.jsx | 5 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |
| `/teacher` | teacher | TeacherHome.jsx, icons.jsx | 6 | FAIL — course request "submit for review" has no admin review queue (course_requests is write-only) | BLOCKED (no browser) | **FAIL** — confirmed product gap (see STAGE4-DECISIONS-AND-BLOCKERS.md) |
| `/teacher/support` | teacher | StatCard.jsx, Button.jsx | 6 | STATIC — path match only; module tests not re-run for this route | BLOCKED (no browser) | **BLOCKED** — browser runtime unavailable |

Notes:
- `/admin` (root) has no page file; login redirects admins to `/admin/integrations`. Status **N/A**.
- `/panel/exams` is a "به‌زودی" (coming soon) nav entry; its route exists and calls 2 endpoints. Its status is STATIC.
- Game / NGL screens do not exist in the source (`grep -i ngl|game` finds none in routes or components). Status **N/A**. The only league surface is `/api/club/league` (disabled by default, `leaderboardEnabled`).
