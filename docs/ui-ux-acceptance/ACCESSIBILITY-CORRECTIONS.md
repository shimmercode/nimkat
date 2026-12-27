# Accessibility Corrections

## Implemented in this stage
1. **Field.jsx** (`components/ui/Field.jsx`):
   - Label is linked to the control with `htmlFor` (an id is generated when none is given).
   - Hint or error text gets an id and is linked to the control with `aria-describedby`.
   - Error state sets `aria-invalid="true"` on the control; the error message keeps `role="alert"`.
   - `required` sets `aria-required` and adds a screen-reader-only "(الزامی)" text (the visible `*` stays `aria-hidden`).
   - Control enhancement only applies to a single child element, so multi-child use no longer throws.
2. **Focus visibility** (previous stage, `kit.css`): `:focus-visible` outline for buttons, icon buttons, sidebar links, and internal page controls.
3. **Button danger** now has an error-colored background (previous stage). Text contrast: white on #B42A48 — **not measured with a contrast tool in this stage** (ratio is expected above 4.5:1 but NOT VERIFIED).
4. **StudentHome**: the wallet and class-join actions now report server errors through `toast` with `err` tone and do not claim success.

## Not verified / open
- Keyboard flow of Modal and Drawer (focus return to trigger) — NOT RUN in a browser.
- Contrast ratios for all button variants (primary, outline, soft, orange, disabled, loading) — NOT MEASURED.
- Screen-reader announcements for the Support chat list — NOT RUN.
- Touch target sizes on mobile — NOT MEASURED.
- Focus order on the student dashboard — NOT RUN.


---
## Stage 4 — accessibility review (source-level, not runtime-verified)

No new accessibility code changes were made in Stage 4. The findings below come from reading source only.

| Area | Observation (source) | Status |
|---|---|---|
| Login mobile input | `id="login-mobile"`, `inputMode="tel"`, `autoComplete="tel"`; Persian digits are normalised by `loginDigits` before submit | Source OK; label association and error announcement not runtime-verified |
| OTP code boxes | Each box has `aria-label="رقم N کد تأیید"`, `inputMode="numeric"`, `autoComplete="one-time-code"` on the first box; paste fills all five boxes | Source OK |
| OTP error | `role="alert"` on the error text | Source OK |
| OTP countdown | Countdown is plain text (`ارسال دوباره تا m:ss`) with no `aria-live` region | GAP (source): countdown changes are not announced. Not changed in this stage because it needs runtime verification and a decision on announcement frequency |
| Resend control | Resend button is shown when the timer ends; backend cooldown is 60 s and returns 429 with `Retry-After` | Source OK |
| Chat composer | Message textarea and attach button exist in `views/panel/Chat.jsx`; the attach dialog has `aria-labelledby` and Escape handling | Source OK; keyboard path not runtime-verified |
| Chat report modal | Report dialog exists with reasons list | Not reviewed in this stage |
| Field.jsx | Stage-2 improvements (`aria-describedby`, `aria-invalid`, accessible required marker) preserved | Unchanged |

Blocked: keyboard-only and screen-reader checks for every route (no browser).
