# Visual QA Report

## Browser availability
- `npx playwright install chromium` was run in the previous stage and failed (download host not allowed). It was not retried in this stage because no change in network allowance was reported.
- **Result: BLOCKED.** No screenshot of the running application was taken. No visual acceptance is claimed.

## What was checked
- **Reference inspection (PDF renders):** STUDENT PANEL and SYSTEM DESIGN were viewed at full page. The other 8 references were NOT viewed in this stage.
- **Static comparison:** StudentHome section order and component structure against the STUDENT PANEL reference. Not a pixel comparison.
- **HTTP smoke test:** earlier stage only (routes return 200). Not repeated after this stage's changes.

## Blocked browser checks (exact list)
1. Student dashboard at 1440, 1024, 768, and 375 px against STUDENT PANEL.pdf.
2. Next-class hero with a real upcoming class and with no class.
3. Wallet charge flow to the payment gateway (test mode only).
4. Join-class flow (window opens only within 15 minutes of start; server enforces).
5. Teacher dashboard, Nimchat, Club, Login/OTP visual comparison.
6. Keyboard navigation and focus indicators on the student dashboard.
7. Mobile sidebar behavior.

Owner action: provide a Chromium binary or an allowed artifact host for Playwright, then run the list above.

---
## Stage 3
- Browser: still BLOCKED (not re-attempted in stage 3). No live screenshots.
- Teacher PDF reference viewed at full page (`design-reference/TEACHER-PANEL.png`). The comparison is static only.


---
## Stage 4 — visual QA

### Reference inspection (static, rendered PDF page)
- NIMCHAT (1 page): three-column layout (conversation list with tabs for `استادها / گپ‌ها / اعلان‌ها`; thread with system invitation card and composer; group info panel with members, group files, and a report button). Inspected.
- NIMKAT CLUB (1 page): dark hero with coin summary, level cards (برنزی, نقره‌ای, طلایی, پلاتینیوم), earn-coins table, active missions, rewards list, and coin history table. Inspected.
- OTP AND SIGN UP OR LOGIN (1 page): two-panel layout. Left green panel with testimonial and statistics; right side with step indicator (شماره موبایل ✓ / کد تأیید / تکمیل پروفایل), five-digit code boxes, countdown, primary button, and a warning banner. Inspected.

### Implementation comparison (static)
- Nimchat: group info panel, system invitation card, and reactions are present in `Chat.jsx`. Group file list is a material-link picker, not the reference's file grid. Differences recorded for the owner; not changed.
- Club: `Club.jsx` contains level, reward, coin, and league labels, and calls real endpoints (`/club`, `/club/sessions`, `/club/academic`, `/club/catalog`, `/club/league`). A coin-history label (`تاریخچه`) is present; its content was not inspected line by line. Visual layout not compared at runtime.
- OTP: step indicator, five boxes, countdown, and resend are implemented in `Login.jsx`. The left-panel statistics are hard-coded (decision D-2).

### Runtime visual QA
- BLOCKED for every route and every reference. Chromium is unavailable. No screenshot of the running app was produced, and no visual-acceptance claim is made.
