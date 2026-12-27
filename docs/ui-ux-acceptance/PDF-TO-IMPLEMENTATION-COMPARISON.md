# PDF → Implementation Comparison

Legend: Reference inspected / Route identified / Implementation compared / Visual verification (VERIFIED | BLOCKED | NOT RUN).

## 1. STUDENT PANEL.pdf → `/panel` (StudentHome.jsx)
- Reference inspected: **YES** (rendered image, full page).
- Corresponding route: **YES** `/panel`.
- Implementation compared: **YES** (static code read + diff against reference).
- Visual verification: **NOT RUN** (Chromium unavailable; no screenshot of the live app).

Differences found and status:
| # | Severity | Reference | Implementation (before this stage) | Status |
|---|---|---|---|---|
| S1 | High | Next class shows a real class | Hero hardcoded: "فیزیک یازدهم · قانون کولن", "سارا محمدی", "جلسه‌ی ۳ از ۸", prep checklist — shown as real data | FIXED: uses `overview.upcoming[0]`; honest empty state if none; prep checklist removed (no data source) |
| S2 | High | Upcoming classes list | Hardcoded UPCOMING array | FIXED: from `overview.upcoming`; empty state |
| S3 | High | Notifications | Hardcoded NOTIFS array | FIXED: from `overview.notifications`; empty state |
| S4 | High | Academic report chart | Hardcoded CHARTS per subject, and a fake teacher note | FIXED: real `GET /api/club/academic` averages; subject tabs and fake note removed (no per-subject data in API) |
| S5 | High | Wallet balance | Default 120000 shown before load | FIXED: shows "—" until loaded |
| S6 | High | Club coins / level | Default 1120 and "نقره‌ای" | FIXED: "—" until loaded; level only from API |
| S7 | High | Cancel an upcoming class | Removed item locally and showed success toast "مبلغ به کیف پول برمی‌گردد" with no API call | FIXED: fake success removed; replaced with "جزئیات" link to calendar |
| S8 | High | Wallet charge | Sent `{amount}` only → server rejects (missing idempotencyKey). On response without `balance`, the UI added the amount locally (fake credit) | FIXED: sends `idempotencyKey`; follows `redirectUrl` only; never changes balance locally |
| S9 | High | Join class | Called `/classes/:id/join` (does not exist) and read `joinUrl` (server returns `url`) — always failed; used id `1` as fallback | FIXED: `POST /api/classroom/:occurrenceId/join` → `{url}` → opens in new tab; disabled when no class |
| S10 | Medium | Profile completion | Default 70% | FIXED: no default; "در حال بررسی" until loaded |
| S11 | Medium | Greeting name | Default "علی" | FIXED: no default name |
| S12 | Medium | Files panel | Falls back to hardcoded FILES list | FIXED: real `/api/materials/mine` only; empty message |
| S13 | Low | "Download" icon button | Navigates to files page but labeled download | NOT CHANGED (label/behavior mismatch remains; minor) |
| S14 | Medium | Design tokens | Hero title 24px, many px sizes | PARTIAL: hero title uses `--nk-fs-h3`; other px sizes NOT migrated |
| S15 | Low | Hero layout/colors | Matches reference structure (dark green card, orange join CTA, KPI cards) | MATCH (structure) |

Layout check (static): Reference left-to-right order (sidebar right in RTL, KPI cards, next-class card, notifications, schedule, report, files) matches StudentHome section order. Not verified visually.

## 2. TEACHER PANEL.pdf → `/teacher` (TeacherHome.jsx)
- Reference inspected: **NO** (not viewed in this stage). Route identified: YES. Implementation compared: **NO**. Visual: NOT RUN.
- Known from previous stage (code read): TodaySchedule, REVIEWS, SETTLEMENTS, and course-request defaults are hardcoded. **NOT FIXED.**

## 3. NIMCHAT.pdf → `/panel/chat`, `/teacher/chat`
- Reference inspected: **NO**. Route identified: YES. Implementation compared: **NO**. Visual: NOT RUN.

## 4. NIMKAT CLUB.pdf → `/panel/club`, `/teacher/club`
- Reference inspected: **NO**. Route identified: YES. Implementation compared: **NO**. Visual: NOT RUN.

## 5. OTP AND SIGN UP OR LOGIN.pdf → `/login`
- Reference inspected: **NO**. Route identified: YES. Implementation compared: **NO**. Visual: NOT RUN.

## 6. Public references (Home, Classes, Teachers, Single class)
- Reference inspected: **NO**. Routes: `/`, `/classes`, `/classes/[id]`, `/teachers/[id]`. Classified as public, out of redesign scope. **No public page was changed.**
- Note: `ClassDetail.jsx` (`/classes/[id]`) is a public page; the wallet/join fixes above do not touch it.

## 7. SYSTEM DESIGN.pdf
- Reference inspected: YES. Comparison: see DESIGN-SYSTEM-COMPLIANCE.md (previous stage).

---
## Stage 3 update — TEACHER PANEL.pdf → `/teacher` (TeacherHome.jsx)
- Reference inspected: **YES** (full page, rendered image `design-reference/TEACHER-PANEL.png`, read at 1600 px).
- Route identified: **YES** `/teacher`. Implementation compared: **YES** (static code read).
- Visual verification: **NOT RUN** (no browser).

| # | Severity | Reference element | Implementation before stage 3 | Status |
|---|---|---|---|---|
| T1 | High | Greeting "خانم محمدی…", "۶ جلسه امروز دارید" | Hardcoded name and count | FIXED — from `/api/panel/overview` (`user.name`, `upcoming`) |
| T2 | High | Today's classes list | Hardcoded TODAY array | FIXED — derived from `overview.upcoming` filtered to today; empty state |
| T3 | High | Join button | `POST /api/classes/1/join` (route does not exist) | FIXED — `POST /api/classroom/:occurrenceId/join` → `{url}` |
| T4 | High | KPI: درآمد مهر تا امروز ۱۴٬۶۲۰٬۰۰۰ and ↗ ۱۸٪ | Hardcoded | FIXED — `GET /api/earnings` `teacherBalance` (toman); delta chip removed |
| T5 | High | KPI: جلسات این ماه ۵۲ | Hardcoded | FIXED — replaced with "جلسات امروز" from real `upcoming` |
| T6 | High | KPI: میانگین امتیاز ۴٫۹ از ۳۱۲ نظر | Hardcoded | FIXED — `GET /api/teachers/:teacherId/reviews` summary (published only); "—" when none |
| T7 | High | KPI: شاگرد فعال ۲۸ ، ↗ ۴ | Hardcoded; no backend endpoint for active students | FIXED — card replaced by "تسویه‌های ثبت‌شده" (real `session_earnings` count). Student-count KPI NOT implemented: no endpoint |
| T8 | High | Course request form defaults (فیزیک دوازدهم، ۶ جلسه، ۱ آذر…) | Pre-filled sample values | FIXED — empty fields; required check for name and subject |
| T9 | High | Course request submit | `POST /api/course-requests` (route does not exist) with wrong field names | FIXED — `POST /api/teacher/course-requests` with server body `{name, subject, start, duration, sessions, min_max, price_range, submit}`; status from response (`pending`/`draft`) |
| T10 | High | Course request status chip "پیش‌نویس" | Fixed initial text | FIXED — empty until a server response |
| T11 | High | Reviews list (زهرا کریمی, مهدی صالحی…) | Hardcoded REVIEWS array with ids 1,2 | FIXED — real published reviews from public teacher endpoint (read-only) |
| T12 | High | Reply to review | `POST /reviews/:id/reply` (wrong path); reply UI on fake items | REMOVED — backend `POST /api/teacher/reviews/:id/reply` works on the legacy `reviews` table, and there is NO endpoint that lists a teacher's replyable reviews. Reply is a documented BLOCKER |
| T13 | High | Settlements table (۱ مهر ۱۴۰۵ … ۶٬۸۴۰٬۰۰۰) | Hardcoded SETTLEMENTS | FIXED — real `session_earnings` rows (teacher share, rial/10 → toman); status shown as "ثبت‌شده" (no settlement-state endpoint exists) |
| T14 | High | Bank line "شبا: IR۰۶ ۰۱۷۰ ···· ۴۲۱۸ · بانک ملی" | Hardcoded financial identifier | REMOVED — no teacher endpoint returns bank tail |
| T15 | High | Levels card (متخصص, ۱۴۸ از ۲۰۰ جلسه, ✓ امتیاز بالای ۴٫۷) | Fabricated progress and criteria; no level system exists for teachers | REPLACED by real application status card (`/api/teacher/application` → `status`); states that levels are not implemented |
| T16 | Medium | Tip banner "نکته‌ی ۴۲" and "امروز" | Static editorial copy presented as daily data | PARTIAL — label "امروز"/number removed; the tip text itself is static product copy (not data) |
| T17 | Low | Button "بانک نکات" | Navigates to /blog (label mismatch) | OPEN |
| T18 | Medium | Mobile/desktop layout, colors, cards | Matches reference structure | MATCH (static); not visually verified |

---
## Stage 4 — NIMCHAT, NIMKAT CLUB, OTP/login (reference vs implementation, static)

| Ref | Reference element (rendered page) | Implementation (source) | Status |
|---|---|---|---|
| N1 | Conversation list with tabs استادها / گپ‌ها / اعلان‌ها | Chat.jsx tabs (TABS constant), real `/api/chats` | MATCH (static) |
| N2 | Unread badge on conversation | Real `unread` from `/api/chats` | MATCH |
| N3 | Thread header with online count "۴ نفر آنلاین از ۹ عضو" | Real `members` with `online` from realtime | MATCH |
| N4 | System invitation card with code and "پیوستن به گپ" | Invitations from `/api/chats` + `/api/chats/:id/invitation` (accept/decline) | MATCH (accept path is real) |
| N5 | Message bubbles with read/sent ticks | `ارسال شد` / `خوانده شد` derived from `last_read_id` | MATCH |
| N6 | Attachment card (PDF with size) | Material link card; no direct upload | PARTIAL — by design (D-6) |
| N7 | Group info panel: rules, members, group files, report-group button | Members real; group-file list is a material picker; rules text static copy | PARTIAL — "گزارش تخلف در گروه" not verified |
| N8 | Composer with send button | Composer + send, idempotent clientId retry | MATCH |
| N9 | Typing indicator "در حال نوشتن…" | Realtime `chat.typing` | MATCH (static) |
| N10 | Hard-coded group member names/roles | None; `members` from API | Not present (good) |
| C1 | Club hero "۳۸۰ سکه تا نیمکت طلایی", coin summary | Real `/club` account coins and level | MATCH (values are real, not copied) |
| C2 | Level cards برنزی/نقره‌ای/طلایی/پلاتینیوم | Labels برنزی, نقره, پلاتین present in `Club.jsx` (grep); layout not compared | PARTIAL — labels only |
| C3 | Active missions with progress | 'ماموریت' labels present (grep); progress data source not traced | PARTIAL — labels only |
| C4 | Ways to earn coins table | Catalog endpoint called (`/club/catalog`); table layout not compared | PARTIAL |
| C5 | Redeemable rewards with coin prices | 'جایزه' labels present (grep); redemption path not traced | PARTIAL |
| C6 | Coin history table | Label present; rows from `/club` (not inspected line by line) | PARTIAL — not verified |
| C7 | Game / NGL section | Not present in source | N/A (D-7) |
| O1 | Two-panel layout: green testimonial panel + form | `Login.jsx` two-panel layout | MATCH (static) |
| O2 | Step indicator: شماره موبایل / کد تأیید / تکمیل پروفایل | Indicator shows all three labels (Login.jsx:154-162); no profile-completion screen follows in this login flow | PARTIAL — step 3 label without a screen |
| O3 | Five-digit code boxes with paste | Five boxes, paste, `one-time-code` | MATCH |
| O4 | "ارسال دوباره تا ۱:۴۷" countdown and resend | Countdown and resend in `Login.jsx` | MATCH |
| O5 | Warning banner about 2-minute validity and 5 attempts | Backend enforces 2 min and 5 attempts; banner text matches | MATCH |
| O6 | Left panel statistics ۱۲٬۴۰۰ / ۳۵۰ / ۴٫۸ | Hard-coded in `Login.jsx` | FAIL — unverified figures (D-2) |
| O7 | Role toggle (not in reference) | Student / teacher / parent toggle | EXTRA — security decision D-1 |
