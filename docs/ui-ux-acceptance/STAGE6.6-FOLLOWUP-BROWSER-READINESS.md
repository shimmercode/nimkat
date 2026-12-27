# Stage 6.6 Follow-up — F3 Browser Acceptance Readiness

**Status: BLOCKED — AUTHORIZED BROWSER RUNTIME REQUIRED.**

Readiness is not completion. No browser test was executed in this follow-up. No browser was installed or downloaded. The Playwright listing is inventory only.

## 1. Environment inspection (read-only)

| Item | Finding |
|---|---|
| Browser binaries on PATH (`chromium`, `chromium-browser`, `google-chrome`, `google-chrome-stable`, `firefox`, `webkit`, `chrome-headless-shell`) | none |
| Playwright version | `@playwright/test` and `playwright-core` **1.64.1** (`frontend/node_modules`) |
| Playwright browser cache (`~/.cache/ms-playwright`) | directory exists; contains only `.links/` (one file). **No browser build.** |
| `PLAYWRIGHT_BROWSERS_PATH` | unset |
| `CHROMIUM_EXECUTABLE_PATH` | not set (the config supports it for an already-present browser) |
| Display | `DISPLAY` and `WAYLAND_DISPLAY` unset; no `Xvfb` or `xvfb-run`. Headless operation was not tested, because no browser exists. |
| Authorized disposable test environment | **Not established.** No running backend or frontend; no disposable database created for browser use. |

## 2. Playwright configuration

`frontend/playwright.config.ts`: `testDir ./tests/e2e`, `workers: 1`. The `webServer` block starts the backend and frontend only when `CI` is set. Otherwise the servers must already be running at `http://localhost:5173` (`TEST_BASE_URL` may override). The browser comes from `CHROMIUM_EXECUTABLE_PATH` when set, otherwise from Playwright's cache. No browser is available by either route.

## 3. The four affected specifications

| Spec | Lines | Teacher IDs in spec | Fixture dependency (from the source) |
|---|---|---|---|
| `page-editor.spec.ts` | 156 | `/teachers/1` (teacher profile editing), `/teachers/2` (public page, expects h1 `امیر رضایی`) | Needs demo IDs 1 and 2 **visible**, i.e. `teacher_accounts` approved for 1 and 2. Also logs in as admin `09120000000` and as `09123334455`; the latter is **not** a seeded user. |
| `remaining-flows.spec.ts` | 36 | none by ID; uses a 12-step teacher application and real admin review | Creates its own applicant (teacher mobile `0916…`, student `0915…`). Admin review must approve through the real flow. No pre-approved teacher is needed by ID. Admin `09120000000` required. |
| `zz-next-modules.spec.ts` | 22 | `/teachers/1` (public SSR page) | Needs demo teacher 1 **visible** (approved). Also creates a student and a parent context. |
| `zz-operations.spec.ts` | 25 | `/teachers/1`; `desk.applications` with `teacher_id === 1` and `status === 'approved'`; classes with `teacher_id === 1` and free capacity | Needs teacher 1 approved, a bookable class for teacher 1 with capacity, and a teacher login. If no approved application exists, the spec's fallback branch runs. |

## 4. Approved-teacher fixture conflict (needs owner decision)

- `backend/src/legacy-data-migration.js` `DEMO_TEACHERS` lists IDs **1–7** as demo teachers. Under HIDE, a demo teacher is visible only when `teacher_accounts` has `status = 'approved'` for that ID (`hiddenTeacherIds`).
- Three of the four specs (`page-editor`, `zz-next-modules`, `zz-operations`) address **demo IDs 1 and/or 2** directly.
- The directive asks for "valid approved, non-demo teacher fixtures". The specs cannot pass with non-demo IDs without changing their hard-coded `/teachers/1` and `/teachers/2` references. Editing those references would change the tests and is not authorized here. Approving the demo IDs in a disposable database would be a fixture decision that the owner has not yet made.
- Creating approvals for IDs 1 and 2 would be fabricating approvals in the test sense. This is not done in this follow-up.

**Owner decision needed:** choose one.
- (a) Authorize approved fixtures for demo IDs 1 and 2 in a disposable database only; or
- (b) authorize the specs to be re-pointed at approved non-demo teachers (a test change that must be reviewed); or
- (c) accept that these four specs stay blocked.

## 5. Other dependencies

- A browser binary (see section 6).
- Disposable backend (port 8000) and frontend (port 5173) started against a temporary `NIMKAT_DATA_DIR`, with `NODE_ENV=development` or `test` (the startup gate accepts only these for a non-production fixture run).
- Seeded admin `09120000000`, and the fixture user `09123334455` required by `page-editor`, which does not exist in the seeds.
- HIDE must remain in force. Its behaviour must not be weakened.

## 6. Environment prerequisite from the owner

**An authorized browser runtime is required:** a Chromium-family browser binary that the owner has approved for this sandbox, supplied by one of:
- a path to an already-installed approved Chromium, to be passed via `CHROMIUM_EXECUTABLE_PATH`; or
- approval of a specific, allow-listed installation source for Playwright browsers 1.64.1.

No installation, download, or infrastructure change was made in this follow-up. Any browser download route is outside the approved sources.

## 7. Minimal run plan (for when the runtime is authorized)

1. Confirm the browser runs headless (`CHROMIUM_EXECUTABLE_PATH` set; no display needed if headless works).
2. Create a temporary `NIMKAT_DATA_DIR`; start the backend on port 8000 with `NODE_ENV=test`; seed; apply only the fixtures the owner approved in section 4.
3. Start the frontend on port 5173 against that backend.
4. Run the four specs: `npx playwright test tests/e2e/page-editor.spec.ts tests/e2e/remaining-flows.spec.ts tests/e2e/zz-next-modules.spec.ts tests/e2e/zz-operations.spec.ts`, saving real output.
5. Run the remaining internal-route specs if feasible, saving real output.
6. Report pass, fail, and blocked counts from the actual run. No result is claimed before it exists.
