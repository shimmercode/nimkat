# STAGE 6.5 — OWNER DECISION REGRESSION

The four Stage 6.4 owner decisions are binding and were not reopened.

| # | Decision | Stage 6.5 result |
|---|---|---|
| 1 | Legacy teachers without an approved application: **HIDDEN** | Intact, with one additional regression test (friendly route) |
| 2 | Static homepage teacher content: **PRESERVED** | Intact (files identical to `HEAD`; preservation test passes) |
| 3 | Editor as a user role: **NOT SUPPORTED** | Intact (no role value; unsupported roles receive 403) |
| 4 | Production `NODE_ENV`: **REQUIRED and enforced** | Source and disposable runtime verified; live configuration NOT VERIFIED |

## 1. Legacy teachers — HIDDEN

### Checks

| Requirement | Result | Evidence |
|---|---|---|
| Unapproved and unlinked profiles remain hidden | Pass | `stage6-4-legacy-hide.test.js` 6/6; `stage6-3-teacher-visibility.test.js` 6/6 |
| Approved profiles remain visible | Pass | `HIDE: a teacher with a valid approved application remains publicly visible on every teacher and class route` |
| Historical records preserved | Pass | `HIDE: historical rows are unchanged by requests and by repeated migration runs`; `stage6-3-migration-safety` `history is preserved` |
| No destructive migration | Pass | Inventory run on a copy: source database and WAL hashes unchanged. Migration tests check no deletion. |
| All public routes use the same visibility policy | Pass with one additional route found and covered (see below) | Route sweep below |

### Public-route sweep (static, then covered)

| Public surface | Guard | Test |
|---|---|---|
| `GET /api/teachers` | `hiddenTeacherIds` filter | `stage6-4-legacy-hide` |
| `GET /api/teachers/:id` | hidden → 404 | `stage6-4-legacy-hide` |
| `GET /api/classes` (list, `totalTeachers`, `suggested`) | list filtered; count computed from filtered list | `stage6-4-legacy-hide` |
| `GET /api/classes/:id` | hidden class → 404 | `stage6-4-legacy-hide` |
| `GET /api/classes/:id/schedule` | `scheduling/index.js` hidden guard; same 404 as unknown id | `stage6-4-legacy-hide` |
| `GET /api/teachers/:id/availability` | `education/availability.js` hidden → 404 | `stage6-4-legacy-hide` |
| `GET /api/teachers/:id/reviews` | `education/reviews.js` hidden → 404 | `stage6-4-legacy-hide` |
| `POST /api/bookings/quote` | `payments/index.js` `quote()` hidden → 404 | `stage6-4-legacy-hide`, `stage6-3-booking-visibility` |
| `POST /api/bookings` | via `quote()` (same guard) | `stage6-4-legacy-hide`, `stage6-3-booking-visibility` |
| `POST /api/friendly` (group booking, **second booking entry point**) | `scheduling.validate` approval check (422) **and** `quote()` hidden guard (404) | **`stage6-5-friendly-hidden` (new in 6.5)** |

Approval-gated joins (`club`, `commerce/earnings`, `classroom`, `education/materials`, `chat`, `panel`) were verified in Stage 6.4 and not changed.

### Finding F-1 (low, not changed): status code differs on the friendly route

- The friendly-group route rejects a hidden teacher's class with **422** and the message "teacher account not yet approved", whereas quote and booking return **404** "class not found", the same answer as an unknown id.
- Reproduction (disposable runtime, `evidence-stage6.5/friendly-probe-output.txt`): hidden teacher → 422, no rows written; approved teacher → 201, one group and one hold created.
- No record is written and the request is rejected. The difference is that the message reveals the teacher's approval state to an authenticated student. Changing it would alter an error contract used elsewhere, and the owner has not decided on it. **Not changed. Owner decision requested.**

### Known consequence (unchanged)

On a fresh development database there are no approved applications, so zero public teachers and zero public classes are shown. Confirmed in development runtime: `GET /api/teachers` → `{"teachers":[]}`.

## 2. Homepage — PRESERVED

| Requirement | Result | Evidence |
|---|---|---|
| `Home.jsx` unchanged | Pass | `git diff --quiet HEAD` exit 0; git blob `b996f99fbe30` at HEAD and now |
| `home-blocks-1.jsx` unchanged | Pass | git blob `d5935962a8b7` at HEAD and now |
| Names, ratings, cards, links preserved | Pass | `homepage-static-preservation.test.ts` 3/3 (reads the source files) |
| No backend visibility bypass introduced | Pass | `hiddenTeacherIds` rules unchanged in 6.5; teacher detail for a hidden id returns 404 (runtime) |

Expected and accepted: the homepage links to `/teachers/1` and `/teachers/2` lead to profiles that are hidden on a database without approvals.

## 3. Editor — NOT SUPPORTED

| Requirement | Result | Evidence |
|---|---|---|
| No Editor user role | Pass | `git grep "role.*'editor'"` over `backend/src` and `frontend/src` (excluding page-builder folder): **no role value**. The only match is a code comment in `auth/index.js`. |
| Supported roles fixed | Pass | `SUPPORTED_ROLES = ['student','teacher','parent','admin']` (`auth/index.js` line 2) |
| Unsupported stored role receives 403 | Pass | `stage6-4-role-authorization` 7/7 (`editor` and `owner` refused on 19 protected routes with FORBIDDEN); `/api/auth/me` returns `user: null` |
| `/editor/*` page-builder remains admin-only | Pass | `backend/src/modules/content/media.js` line 6: `app.get('/api/editor/media', auth, requireRole('admin'), …)`; `/api/pages` and `/api/editor/media` tests use admin |
| `moderator` is a chat-room membership role, not a product user role | Pass | `chat_members.role` only (`chat/index.js` lines 120, 140; `chat/membership.js` line 9); no user role value |

**Scope note:** the admin page-builder is named "editor" in its route paths and folders. It is a feature, not a role, and it is admin-only. It was not renamed, because renaming was not requested. **Owner decision requested** if the feature name should change.

## 4. Production mode — REQUIRED and enforced

- Source enforcement and disposable runtime enforcement: **verified**, see `STAGE6.5-PRODUCTION-ENVIRONMENT-VERIFICATION.md`.
- `backend/tests/stage6-4-production-env.test.js`: 9/9 pass (rerun in the full suite, 284/284).
- Live `NODE_ENV` configuration: **NOT VERIFIED — LIVE PRODUCTION NODE_ENV CONFIGURATION NOT PROVIDED**.
- Release bundle does not contain the gate: **Finding F-2 (medium)**.

## Changes to product code in Stage 6.5

**None.** The only code file added in this stage is `backend/tests/stage6-5-friendly-hidden.test.js`, a regression test. No product behaviour was changed to make a test pass.
