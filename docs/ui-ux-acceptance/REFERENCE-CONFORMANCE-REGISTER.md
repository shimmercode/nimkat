# Reference Conformance Register

Format: ID · reference · route/component · finding · severity · status · evidence.

| ID | Reference | Route/component | Finding | Sev | Status |
|---|---|---|---|---|---|
| RC-01 | STUDENT PANEL | /panel · StudentHome.jsx | Hardcoded next class, upcoming, notifications, chart, files, note | High | FIXED (real API / empty states) |
| RC-02 | STUDENT PANEL | /panel · wallet charge | Wrong request (no idempotencyKey); local fake credit | High | FIXED |
| RC-03 | STUDENT PANEL | /panel · join class | Wrong endpoint and response field | High | FIXED |
| RC-04 | STUDENT PANEL | /panel · cancel class | Fake success (local removal + toast) | High | FIXED (removed) |
| RC-05 | STUDENT PANEL | /panel · KPI defaults | Mock balance/coins/level | High | FIXED |
| RC-06 | STUDENT PANEL | /panel · profile banner | Mock 70% / "علی" | Medium | FIXED |
| RC-07 | STUDENT PANEL | /panel · files download icon | Label says download; navigates | Low | OPEN |
| RC-08 | STUDENT PANEL | /panel · px font sizes | Not migrated to tokens | Low | PARTIAL |
| RC-09 | TEACHER PANEL | /teacher · TeacherHome.jsx | Hardcoded schedule, reviews, settlements | High | OPEN — reference not yet compared |
| RC-10 | NIMCHAT | /panel/chat | Not compared | — | NOT RUN |
| RC-11 | NIMKAT CLUB | /panel/club | Not compared | — | NOT RUN |
| RC-12 | OTP / LOGIN | /login | Not compared | — | NOT RUN |
| RC-13 | Public PDFs (4) | /, /classes, /teachers, /classes/[id] | Reference only; out of scope | — | N/A (no change made) |
| RC-14 | SYSTEM DESIGN | global tokens | Global t-* and radii differ from reference | Medium | DOCUMENTED (kept for public pages) |
| RC-15 | SYSTEM DESIGN | Button danger/orange | danger was outline; orange missing | Medium | FIXED (previous stage) |

---
## Stage 3 additions
| ID | Reference | Route/component | Finding | Sev | Status |
|---|---|---|---|---|---|
| RC-16 | TEACHER PANEL | /teacher · TeacherHome.jsx | Schedule, KPIs, reviews, settlements, course request, bank line, level card hardcoded | High | FIXED except reply (BLOCKED) and student-count KPI (no endpoint) |
| RC-17 | TEACHER PANEL | /teacher · join | wrong endpoint `/classes/1/join` | High | FIXED |
| RC-18 | TEACHER PANEL | /teacher · course request | wrong endpoint and field names | High | FIXED |
| RC-19 | TEACHER PANEL | /teacher · review reply | no list endpoint for replyable legacy reviews | High | BLOCKED (backend) — reply UI removed, not simulated |
| RC-20 | TEACHER PANEL | /teacher · bank line | hardcoded IBAN tail | High | REMOVED |
| RC-21 | TEACHER PANEL | /teacher · levels | fabricated ladder/progress | Medium | REPLACED with real status |
| RC-22 | NIMCHAT | /panel/chat, /teacher/chat | not compared | — | OPEN |
| RC-23 | NIMKAT CLUB | /panel/club, /teacher/club | not compared | — | OPEN |
| RC-24 | OTP / LOGIN | /login | not compared | — | OPEN |

---
## Stage 4 additions
| ID | Reference | Route/component | Finding | Sev | Status |
|---|---|---|---|---|---|
| RC-25 | NIMCHAT | `/panel/chat`, `/teacher/chat` | Attachments are material links, not uploads | Low | BY DESIGN (D-6) |
| RC-26 | NIMCHAT | group info | "گزارش تخلف در گروه" not verified | Low | BLOCKED (runtime) |
| RC-27 | NIMKAT CLUB | `/panel/club` | Coin history content not inspected line by line | Low | BLOCKED (runtime) |
| RC-28 | NIMKAT CLUB | `/panel/club` | Game / NGL absent | — | N/A (D-7) |
| RC-29 | OTP | `/login` | Left-panel statistics hard-coded | Medium | BLOCKED — owner decision (D-2) |
| RC-30 | OTP | `/login` | Role toggle permits teacher/parent self-registration | High | BLOCKED — security decision (D-1) |
| RC-31 | OTP | `/login` | Step 3 label shown; no profile-completion screen in this flow | Low | OPEN |
| RC-32 | Student / Teacher nav | PanelLayout | Hard-coded badges | Medium | FIXED (IMP-16) |
