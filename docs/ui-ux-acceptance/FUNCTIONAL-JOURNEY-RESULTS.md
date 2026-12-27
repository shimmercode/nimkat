# Functional Journey Results

Status: **NOT EXECUTED in a browser.** Playwright Chromium could not be installed (see RESPONSIVE-ACCESSIBILITY-REPORT.md). Results below are static-code and HTTP-level only.

| Journey | Role | Result | Evidence |
|---|---|---|---|
| Login/session restore | all | NOT RUN (browser). Code: AuthProvider loads /auth/me; PageAccess redirects to /login?next= | code read |
| Open /panel/support, list threads, create thread, send message, escalate | student | BLOCKED (browser). Code uses `/api/support/threads`, `/messages` (with clientId), `/escalate`; 503/409/429 errors surfaced via toast | code + HTTP 200 on route |
| Same support journey | teacher, parent | BLOCKED (browser) | code |
| Admin refunds list and review (credited/rejected, note ≥10) | admin | BLOCKED (browser). Note validation is client-side; server validates eligibility and ledger | code |
| Editor home list → open editor | admin | BLOCKED (browser) | code + HTTP 200 |
| Admin nav to every admin page inside shell | admin | BLOCKED (browser) | build |
| Student dashboard real data | student | FAIL — mock arrays in StudentHome | code |
| Teacher dashboard real data | teacher | FAIL — mock arrays in TeacherHome | code |
| Cross-role access (student → /admin/refunds; parent → /panel) | all | Server-side protection expected from requireRole; NOT RUN | code (PageAccess + server) |
| Payments / SMS | — | NOT RUN (out of bounds: no real payments, no real SMS) | — |

Unsupported actions found: teacher reviews reply UI, parent finance/shop/friendly UI (backend exists, no page). Not simulated.

---
## Stage 3 — static journey results (no browser)
| Journey | Result |
|---|---|
| Teacher: dashboard loads real overview/application/earnings | Static PASS (code path); not executed |
| Teacher: join class via classroom endpoint | Static PASS (contract matched to server route); server window rules unchanged; not executed |
| Teacher: submit course request (draft/submitted) | Static PASS (matched to server body); not executed |
| Teacher: reply to review | BLOCKED — no endpoint lists replyable reviews; UI removed |
| Teacher: settlements list | Static PASS (real earnings rows); not executed |
| Student: wallet charge (idempotencyKey, redirect only) | Static PASS (contract matched); not executed; charge is a real payment intent, no real payment made |
| Student: cancel class | Removed (no backend cancel for students) — no fake success |
| Nimchat, Club, OTP, parent, admin, editor journeys | NOT RUN |


---
## Stage 4 — functional journeys (automated where marked)

| Journey | Method | Result |
|---|---|---|
| Student charges wallet, gateway not configured | Automated (test 1) | PASS: 503, no payment intent, balance 0 |
| Student charge validation (amount bounds, key shape, non-integer) | Automated (test 2) | PASS: 400 for all invalid inputs |
| Student charge retry with same key | Automated (test 3) | PASS: same intent returned, no new provider call, balance unchanged |
| Student charge reuse of key with different amount | Automated (test 3) | PASS: 409 |
| Student dashboard overview identity and arrays | Automated (test 4) | PASS: own identity, arrays, no phone number |
| Student classroom join without a seat | Automated (test 5) | PASS: 403/404/409, no join URL |
| Student classroom join with a seat, time window, host allowlist | services.test.js (existing) | PASS (existing suite) |
| Teacher course request as draft / submit | Automated (test 6) | PASS: draft and pending stored correctly |
| Teacher course request invalid input | Automated (test 6) | PASS: 400 |
| Teacher course request without approved profile | Automated (tests 6, 7) | PASS: 403 |
| Teacher settlement view | Automated (test 8) | PASS: teacher_rial in rial, no affiliate identity |
| Affiliate settlement view | Automated (test 8) | PASS: affiliate_rial only |
| Public review summary when empty | Automated (test 9) | PASS: count 0, average null, empty list |
| Teacher submits course request that an admin reviews | Code read | FAIL: no admin route reads `course_requests`; submission is write-only |
| Teacher replies to a review | Code read | BLOCKED: reply endpoint writes to seeded legacy `reviews`; no real replyable list (see decisions doc) |
| Student / teacher chat membership and privacy | Automated (test 11) | PASS |
| Admin creates a private group; students cannot | Automated (test 11) | PASS |
| Chat send, idempotent retry, conflicting clientId | Automated (test 11) | PASS |
| Chat attachments | Code read | Chat has no upload endpoint. An attachment is a link to a material the sender can access, embedded in the text. Recipients download through `/api/materials/:id/download` with a fresh authorization check. Materials must pass the malware scanner before publication (materials.js). PASS by design; the sender can reveal a material name to room members |
| OTP request/verify | Code read + existing auth tests | PASS for security controls; role self-selection decision open |
| Browser user journeys (any role) | Not run | BLOCKED: no browser runtime |
