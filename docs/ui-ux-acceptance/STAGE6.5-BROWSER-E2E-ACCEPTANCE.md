# STAGE 6.5 — BROWSER E2E ACCEPTANCE

## Status: BLOCKED — USABLE BROWSER RUNTIME UNAVAILABLE

No browser end-to-end test was executed in Stage 6.5. **No browser E2E result is claimed.** Nothing in this report is a substitute for browser execution: no screenshot was taken, and no SSR, unit, static, or HTTP result is presented as browser acceptance.

## Read-only environment inspection (performed in this stage)

| Item | Finding | Evidence |
|---|---|---|
| Playwright packages | `@playwright/test` 1.64.1 and `playwright-core` 1.64.1 installed in `frontend/` | `npm`/`node -e` version read |
| Playwright config | `frontend/playwright.config.ts`: `testDir ./tests/e2e`, `webServer` only when `CI` is set, `CHROMIUM_EXECUTABLE_PATH` optional | file read |
| Browser cache | `~/.cache/ms-playwright/` contains only `.links` (empty) | directory listing |
| System browsers on PATH | None of `chromium`, `chromium-browser`, `google-chrome`, `google-chrome-stable`, `chrome`, `firefox`, `msedge`, `headless_shell`, `brave` | `command -v` |
| Browser binaries on disk | None found (filesystem search for `chrome`, `chromium*`, `headless_shell`, `firefox`, `msedge`) | `find` (bounded, read-only) |
| Python Playwright | Not installed (`ModuleNotFoundError`) | `python3 -c` |
| Container runtime | No Docker | `command -v docker` |
| Display | `DISPLAY` unset | `echo` |
| `CHROMIUM_EXECUTABLE_PATH` | Not set | environment |

## Why no browser was obtained

- The sandbox's outbound-host allowlist covers GitHub, npm, and PyPI. The Playwright browser CDN is not on it. Stage 6.3 recorded `npx playwright install chromium` → `Download failure`. Stage 6.5 did not retry the download, following the rule not to download from blocked CDNs.
- Installing a browser from an npm or PyPI package would be a download from an unapproved source, so it was not done.
- No Render, VPS, or new hosting service was used, and no paid infrastructure was added.

## Existing browser suite (inventoried, not executed)

`npx playwright test --list` (lists tests without launching a browser; exit 0): **51 tests in 11 files** under `frontend/tests/e2e/`. Evidence: `evidence-stage6.5/playwright-list-output.txt`.

Files: `blog-guest`, `community-ui`, `login-search-regression`, `page-editor`, `remaining-flows`, `support-responsive`, `zz-club-audit`, `zz-commerce`, `zz-editor-advanced`, `zz-next-modules`, `zz-operations`.

**Risk for the future browser run (not a defect in the application):** four of these files depend on public teacher profiles that the Stage 6.4 HIDE rule hides on a fresh development database with no approved applications:

- `page-editor.spec.ts`: `/teachers/1`, `/teachers/2` (`h1` `امیر رضایی`).
- `remaining-flows.spec.ts`: teacher profile routes.
- `zz-next-modules.spec.ts`: public teacher SSR check.
- `zz-operations.spec.ts`: `/teachers/1` booking link `انتخاب جلسه و رزرو`.

These specs will fail on policy grounds until they seed an approved application, or until the owner decides how the browser suite should be fixtured. Their assertions were **not** changed in this stage.

## Required browser coverage — status for every item

Every item below is **Not tested — BLOCKED** in a browser. The "non-browser evidence" column names the automated test that covers the same behaviour at the API or unit level. That evidence is not browser acceptance.

| Area | Item | Browser result | Non-browser evidence (not browser) |
|---|---|---|---|
| A | Student / teacher / parent / admin login | BLOCKED | `stage6-4-role-authorization`, `auth.test.js` (API) |
| A | Unsupported stored role cannot reach protected pages | BLOCKED | `stage6-4-role-authorization` 7/7 (API, 403) |
| A | Logout and session handling | BLOCKED | `auth.test.js` (API cookies) |
| A | Role-specific navigation | BLOCKED | `ngl-nav-visibility.test.ts` 8/8 (server-rendered markup, **not browser**) |
| B | Approved teacher appears publicly | BLOCKED | `stage6-3-teacher-visibility`, `stage6-4-legacy-hide` (API) |
| B | Teacher without approved application is hidden | BLOCKED | `stage6-4-legacy-hide` (API) |
| B | Direct hidden-profile access denied | BLOCKED | `stage6-4-legacy-hide` (API, 404) |
| B | Hidden teacher classes not public | BLOCKED | `stage6-4-legacy-hide` (API) |
| B | Hidden teacher schedules inaccessible | BLOCKED | `stage6-4-legacy-hide` (API) |
| B | Hidden teacher quote and booking rejected, no record | BLOCKED | `stage6-4-legacy-hide`, `stage6-3-booking-visibility` (API); `stage6-5-friendly-hidden` (API) |
| C | Parent isolated from other students | BLOCKED | `stage6-parent`, `stage6-parent-contract` (API) |
| C | Parent sees only authorised linked data | BLOCKED | `stage6-parent-contract` (API) |
| C | Unapproved teacher cannot use restricted capabilities | BLOCKED | `stage6-teacher-policy`, `stage5-approval` (API) |
| C | Approved teacher functionality operational | BLOCKED | `stage6-teacher-policy`, `stage6-4-legacy-hide` control (API) |
| D | Ten NGL games: player-only access, ownership, validation, history isolation, duplicate protection, reward integrity, no real-money payout, navigation and errors | BLOCKED (all ten games) | `gameleague.test.js` (14), `stage6-2-ngl-authorization` (22), `stage6-3-ngl-ownership` (2), `gameleague-reconciliation` (5) — API level |
| D | Admin-only game-management screens | BLOCKED | `stage6-2-ngl-authorization` (API, 403) |

## Required browser record fields

Route, user role, action, expected, actual, result, screenshot/trace path, console errors, and network failures: **none recorded**, because no browser run occurred. No screenshot or trace file was generated, and none is claimed.

## Required to close this item

1. A usable browser runtime obtained through an approved channel (for example, a browser already installed on the test host, supplied via `CHROMIUM_EXECUTABLE_PATH`).
2. Fixtures for the four specs listed above, or an owner decision on their expected behaviour under HIDE.
3. A genuine run of the 51 specs and the browser-only checks in section A–D, with the record fields above.

Until then this item remains **BLOCKED**.
