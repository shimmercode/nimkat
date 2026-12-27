# Responsive and Accessibility Report

## Browser availability
- `npx playwright install chromium` **failed** (download host not in allowed network). No system Chromium found. Result: **BLOCKED**. No screenshots were taken. No visual browser acceptance is claimed.
- Owner action: provide Chromium (e.g., system package or allowed artifact host) or approve an allowed download host, then run the Playwright suite.

## Static accessibility checks in new code [CODE]
- Forms: `Field` associates label with control via `htmlFor`; required marked; `aria-invalid` set on error; hints linked by layout (no `aria-describedby` yet — gap).
- Tables: `<caption>`, `<th scope="col">` used in RefundsAdmin and EditorHome. Wrapped in `nk-table-wrap` for horizontal scroll.
- Modal: Esc, focus first control, overlay close, body scroll lock (per Modal.jsx). Focus return to trigger not verified.
- Live regions: Support message list uses `aria-live="polite"`; loading and error states use role-appropriate markup (not verified in browser).
- Touch targets: `.btn` sizes from existing styles; not measured.
- Contrast: uses existing palette; not measured with a tool.

## Responsive
- kit.css uses `auto-fit` grids and `min()`-style widths; the support page uses a 2-column grid (`minmax(0,1fr) 320px`) that **has no mobile breakpoint in JS** — relies on `.nk-grid` responsive rules in kit.css. Not visually verified at 375/768/1280 px. Risk: sidebar-to-content layout at mobile widths unverified.
- Admin shell: PanelLayout collapses to a single column under `responsive.css` (existing rule `.panel-body` at max-width). Not visually verified.


---
## Stage 4 — responsive review

- Mobile layout of the login/OTP screen and the Nimchat three-column layout could not be rendered or measured (no browser).
- Reference PDF (NIMCHAT.png, OTP-AND-SIGN-UP-OR-LOGIN.png, NIMKAT-CLUB.png) reviewed visually at the rendered resolution. Layout notes are recorded in VISUAL-QA-REPORT.md.
- No responsive CSS was changed in Stage 4.
- Status: BLOCKED for every route (no browser viewport testing).
