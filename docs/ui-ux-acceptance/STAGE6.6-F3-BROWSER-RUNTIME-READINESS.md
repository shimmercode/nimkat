# Stage 6.6 — F3 Browser Runtime Readiness

**Status: BLOCKED — AUTHORIZED BROWSER RUNTIME REQUIRED.**

Read-only checks. No browser was installed or downloaded. No test was run in a browser.

## Findings (checked this turn)

| Item | Result |
|---|---|
| Browser binaries (`chromium`, `chromium-browser`, `google-chrome`, `google-chrome-stable`, `firefox`, `webkit`, `chrome-headless-shell`, `headless_shell`) | none on PATH; none found under `/usr`, `/opt`, or `/home/user` (depth 5) |
| Playwright version | `@playwright/test` **1.64.1** (`frontend/node_modules`) |
| Playwright browser cache (`~/.cache/ms-playwright`) | exists; contains only `.links/` (1 file). **No browser build.** |
| `PLAYWRIGHT_BROWSERS_PATH` | unset |
| `CHROMIUM_EXECUTABLE_PATH` | unset (`frontend/playwright.config.ts` supports it for an approved, already-present browser) |
| Display | `DISPLAY` and `WAYLAND_DISPLAY` unset; no `Xvfb` or `xvfb-run`. Headless operation untested because no browser exists. |
| Backend listener (`127.0.0.1:8000`) | not listening |
| Frontend listener (`127.0.0.1:5173`) | not listening |
| Disposable environment | none running; not created in this stage |

## Playwright configuration (read)

- `testDir ./tests/e2e`, `workers: 1`, `timeout 60000`.
- `webServer` starts the backend (`npm start --prefix ../backend`, port 8000) and the frontend (`npm start`, port 5173) **only when `CI` is set**. Otherwise both must already be running.
- `baseURL` from `TEST_BASE_URL` or `http://localhost:5173`.
- The browser comes from `CHROMIUM_EXECUTABLE_PATH` when set; otherwise from Playwright's managed cache, which is empty.

## Consequence

No browser can be launched. Running `npx playwright test` now would fail at browser launch. Test discovery (`--list`, 51 tests in 11 files) is inventory only and is **not** acceptance. Nothing in this record counts as browser evidence.

## Prerequisites from the owner

1. **An authorized browser binary**, supplied by one of:
   - (a) a path to an already-installed, owner-approved Chromium, passed as `CHROMIUM_EXECUTABLE_PATH`; or
   - (b) owner approval of a specific installation source for Playwright 1.64.1 browsers.
   Neither route is used without this approval.
2. **Confirmation of headless execution** (a) or (b) must support headless mode in this sandbox. No display is currently available; headless is expected but untested.
3. **Fixture decision** from the migration plan (`STAGE6.6-F3-NON-DEMO-FIXTURE-MIGRATION-PLAN.md`): approval of the non-demo fixture approach, which requires owner approval before any spec is changed.

## Run plan once authorized (not executed)

1. Confirm the browser launches headless (`CHROMIUM_EXECUTABLE_PATH`).
2. Create a temporary `NIMKAT_DATA_DIR`; start the backend on port 8000 with `NODE_ENV=test`.
3. Start the frontend on port 5173 against that backend.
4. Run the four specs, saving real output.
5. Run the broader internal-route suite if feasible, saving real output.

Until these prerequisites are met, the status stays **BLOCKED — AUTHORIZED BROWSER RUNTIME REQUIRED**.
