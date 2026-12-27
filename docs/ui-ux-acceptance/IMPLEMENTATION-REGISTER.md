# Implementation Register — this session

| ID | Change | Files | Verification |
|---|---|---|---|
| IMP-01 | Baseline SHA-256 manifest (209 files) | docs/master-review/BASELINE-MANIFEST.sha256 | sha256sum -c: only IMP-03/IMP-08 files differ |
| IMP-02 | UI kit CSS (nk- classes) | frontend/src/components/ui/kit.css | build OK |
| IMP-03 | Root layout imports kit.css | frontend/src/app/layout.tsx | build OK |
| IMP-04 | UI primitives + barrel | components/ui/{Card,StatCard,Badge,Button,PageHeader,Breadcrumbs,States,Field,Modal,Tabs,index}.jsx/js | tsc + build OK |
| IMP-05 | Student support page | views/panel/Support.jsx, app/(student)/panel/support/page.tsx | build; HTTP 200 |
| IMP-06 | Teacher support page | app/(teacher)/teacher/support/page.tsx | build; HTTP 200 |
| IMP-07 | Parent support page | app/(parent)/parent/support/page.tsx | build; HTTP 200 |
| IMP-08 | Shared PanelLayout nav corrections (4 dead links removed, 2 repointed) | frontend/src/layouts/PanelLayout.jsx | build OK |
| IMP-09 | Admin layout shell (PageAccess + PanelLayout admin) | app/(admin)/admin/layout.tsx | build; HTTP 200 on /admin/analytics |
| IMP-10 | Admin refunds review page (real API) | views/RefundsAdmin.jsx, app/(admin)/admin/refunds/page.tsx | build; HTTP 200 |
| IMP-11 | Editor home page (real `/api/pages`) | views/EditorHome.jsx, app/(admin)/editor/home/page.tsx | build; HTTP 200 |
| IMP-12 | Helpers `.nk-truncate`, `.nk-meta` | kit.css | build OK |

Not implemented (stated honestly):
- Replacing mock data in StudentHome / TeacherHome.
- Migrating existing views to the kit (Calendar, Chat, Finance, Materials, Commerce, Analytics, all admin pages, Editor).
- Teacher reviews-reply page, parent finance/friendly/shop pages.
- Any CSP/nonce, Next.js upgrade, or dependency change (requires owner approval).
- Route-level CSS splitting for kit.css.

Dependency changes: none. `npm install` was run to enable build; `package-lock.json` change reverted.
Commits/pushes/deploys: none.

---
## Stage 3 implementation
| ID | Change | Files | Verification |
|---|---|---|---|
| IMP-13 | Teacher dashboard: real overview/application/earnings/reviews data; fixed join, course-request contracts; removed fake KPIs, reviews, settlements, IBAN, level ladder | frontend/src/views/panel/TeacherHome.jsx | tsc PASS; vitest 24/24; build PASS |
| IMP-14 | Student dashboard integration (stage 2, verified static) | StudentHome.jsx | build PASS |
| IMP-15 | Field.jsx: aria-describedby, aria-invalid, aria-required, sr-only "(الزامی)" | components/ui/Field.jsx | build PASS |

Not done in stage 3: Nimchat, Club, OTP/login review and fixes; parent, admin, editor route-level audit; browser verification; backend contract tests (backend unchanged).


---
## Stage 4 implementation register

| ID | Change | Files | Verification |
|---|---|---|---|
| IMP-16 | Removed fabricated nav badges: student "کلاس‌های من" `۲`, student "نیم‌چت" `۵`, teacher "نیم‌چت" `۱۲`. Unread counts were not wired, so no number is shown. | frontend/src/layouts/PanelLayout.jsx | tsc 0; vitest 24/24; build 0 |
| IMP-17 | Server-side validation for teacher course requests: name 2–150 and subject 2–100 characters, text fields ≤200, `sessions` integer 0–200 (numeric strings accepted). Teacher-profile 403 check still runs first. | backend/src/server.js | stage4 test 6 (400 cases, 200 draft/pending, stored types) |
| IMP-18 | Teacher settlement rows whitelisted: teacher rows now expose `booking_id, occurrence_id, gross_rial, teacher_rial, created_at` only. `affiliate_uid` and `teacher_uid` are no longer returned. Affiliate rows unchanged. | backend/src/modules/commerce/earnings.js | stage4 test 8; frontend uses only `teacher_rial`, `occurrence_id`, `created_at` (verified by grep) |
| IMP-19 | Removed the caller's phone number from the profile-completion payload (`/api/panel/overview`, `/api/panel/profile`, and the profile save response). The UI does not read it. | backend/src/modules/panel/index.js | stage4 test 4 |
| IMP-20 | New integration contract test file: 11 tests against the real `server.js` on an isolated temporary data directory with synthetic users. | backend/tests/stage4-contracts.test.js | `node --test` 11/11 |
| IMP-21 | Route contract scanner for all 42 internal routes (reproducible, static). | docs/ui-ux-acceptance/evidence/route-contract-scan.py and .json; stage4-route-status.md | 42 routes, 0 unmatched after scanner fix |

Not implemented (blocked, see STAGE4-DECISIONS-AND-BLOCKERS.md): teacher review reply, admin review queue for course requests, OTP role restriction, login statistics decision, seeded sample data policy, chat file upload (chat uses material links by design).
