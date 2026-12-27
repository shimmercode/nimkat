# Design System Compliance — SYSTEM DESIGN.pdf vs code

Reference: `/tmp/arena-coding-uploads/SYSTEM DESIGN.pdf` (rendered: `design-reference/SYSTEM-DESIGN.png`, crops `design-reference/sd-*.png`).
Status: MATCH / CHANGED (this session) / GAP (not changed, reason given).

## Colors — MATCH
Reference hex values equal `global.css :root`: Primary #0A6847, Primary 900 #053D29, Secondary #21A878, Secondary 50 #E3F4EC, Accent #F28A3D, Accent 800 #9C4F14, Accent 50 #FDEEE2, Neutral 50/200/500/700/900 = #F3F6F4 / #D9E1DE / #89938F / #46514D / #17211E, Error #B42A48, Error 50 #FDE1E7.

## Typography — GAP (internal layer aligned; global unchanged)
| Style | Reference | global.css `t-*` (public pages) | Internal (`kit.css` `--nk-fs-*`) |
|---|---|---|---|
| Display | 48 / 1.3 Black | 64 / 1.12 | 48 / 1.3 (token defined, not yet used) |
| Heading 1 | 36 / 1.4 Black | 48 / 1.33 | 36 / 1.4 — CHANGED (page titles) |
| Heading 2 | 28 / 1.5 Black | 40 / 1.4 | 28 / 1.5 (mobile page title) |
| Heading 3 | 20 / 1.6 ExtraBold | 32 / 1.5 | 20 / 1.6 — CHANGED (modal/drawer titles) |
| Heading 4 | 17 / 1.7 ExtraBold | 24 | 17 / 1.7 (token) |
| Lead / Body / Small / Caption | 17/2.0, 15/1.9, 13/1.8, 12/1.7 | 24/1.66, 16/1.75, 14/1.7, 12/1.66 | tokens defined |
- Global `t-*` NOT changed: public pages (out of scope) use them; changing them would alter approved public pages.
- Internal dashboards still use many hard-coded px sizes (e.g. 13.5px, 14.5px, 16.5px). Full migration to the tokens is GAP.

## Spacing — GAP → token added
Reference scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80. Added `--nk-space-*` tokens in kit.css. Existing code uses ad-hoc values (e.g. 14px, 18px, 22px in kit.css); not normalized.

## Radius — GAP → token added
Reference: sm 8, md 12, lg 16, xl 20, 2xl 28, full. Global has xl 24 and 2xl 32, which differ. Added `--nk-radius-*` tokens matching the reference. Global radii unchanged (public pages).

## Shadows — MATCH (names differ)
Reference: Shadow SM / MD / LG. Global: `--shadow-sm/md/lg` (present). Used as-is.

## Icons — MATCH
All 30 reference icons exist in `components/icons.jsx` (gift, crown, heart, star, wallet, clock, calendar, home, chat, bell, users, user, search, coins, globe, headset, lock, bulb, send, file, shield, phone, mapPin, video, book, medal, receipt, userPlus, bench, cap). Reference: 2px stroke, 20 or 24 px.

## Buttons — CHANGED
| Reference variant | Code | Status |
|---|---|---|
| Primary (دکمه‌ی اصلی) | `primary` | MATCH |
| Orange CTA (دکمه‌ی نارنجی) | `orange` added to Button.jsx (`btn-orange`) | CHANGED |
| Bordered green | `outline-green` | MATCH |
| Bordered neutral | `outline` | MATCH |
| Soft green (ملایم) | `soft` | MATCH |
| Ghost with arrow (بدون زمینه) | `ghost` | MATCH |
| Disabled | `[disabled]` in global | MATCH |
| Danger (not in reference, uses error color) | was outline; now `danger` = `btn-danger` (error bg) | CHANGED (bug: danger looked like outline) |
| Outline orange | `outline-orange` added | CHANGED |
| Sizes L 56 / M 48 / S 38 px height | `lg`/`md`/`sm` | GAP — paddings/fonts approximate; heights not exact |
| Icon-only round | `btn-icon-round` | MATCH |

## Chips & badges — MATCH (existing)
Reference chip states: active (primary), outline with icon, soft green/orange/error, dark "برتر ماه". All exist in global `.chip.*`. Kit `Badge` tones cover neutral/success/warning/danger/info/accent/outline.

## Form controls — MATCH (partly)
- Input: default border, focus ring (green halo) ✔, error (red border + icon + message) ✔ (`Field` error prop), helper text ✔, placeholder ✔.
- Select, textarea: present. Toggle (on/off) ✔ `.toggle`. Checkbox, radio, progress bar, segmented control (online/in-person) ✔ `.segmented`.
- GAP: focus ring for buttons/links was missing for keyboard users → added `:focus-visible` outline in kit.css (CHANGED).
- GAP: `aria-describedby` not linked from hint/error to input (Field.jsx).

## Avatars — MATCH
Reference: square letter avatars in green, orange, dark, tints, gray, and a dashed "unavailable" state. Existing `.avatar` variants cover these. Kit `Avatar` covers size md/lg.

## Layout & motion — GAP
- Reference shows container width ~1280 with 24–32 px gutters. Panel layout uses 1360px max — close, not normalized.
- z-index and motion tokens added (`--nk-z-*`, `--nk-ease`, `--nk-dur`) but existing modals/toasts still use literal z-indexes.

## Not yet verified against the other 9 reference PDFs
Rendered to PNG in `design-reference/` (Home, Classes, Single Class, Teachers, Student Panel, Teacher Panel, NimChat, Nimkat Club, OTP/Login). Their visual layouts have NOT been compared with the code yet. Their text is partly unreadable through PDF extraction (font encoding), so comparison requires viewing the PNGs. Items 1–9 of the next steps below.

## Next steps
1. Compare STUDENT-PANEL and TEACHER-PANEL reference PNGs with StudentHome/TeacherHome and the new kit (after removing mock data).
2. Compare NIMCHAT and NIMKAT CLUB references with Chat and Club views.
3. Compare CLASSES, SINGLE CLASS, TEACHERS references with public pages (out of scope for redesign, only consistency check).
4. Compare OTP/login reference with the login page (public auth entry).
5. Migrate internal views from hard-coded sizes to `--nk-fs-*` and `--nk-space-*`.
6. Link `aria-describedby` in Field.jsx.
7. Browser screenshots to compare with the reference (still BLOCKED: Chromium unavailable).

## Changes made in this step
- `frontend/src/components/ui/kit.css`: token layer (`--nk-*`), `:focus-visible` rules, `.btn-danger`, page title and modal/drawer title sizes aligned to reference.
- `frontend/src/components/ui/Button.jsx`: variants `orange`, `outline-orange`; `danger` now red.
- Verification: `tsc --noEmit` PASS; `vitest` 24/24 PASS; `next build` PASS. No global CSS or public page changed.
