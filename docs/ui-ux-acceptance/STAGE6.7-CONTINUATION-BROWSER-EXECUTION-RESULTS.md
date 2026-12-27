# Stage 6.7 Continuation — Browser Execution Results

**Result: BLOCKED. No browser E2E test passed in this stage.**

## Browser availability (inspected, not installed)

- Required by the project's Playwright 1.64.1: Chromium `chromium_headless_shell-1248` (Chrome for Testing 156.0.8078.4).
- Path looked up: `/home/user/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell` — **does not exist**.
- Earlier attempts in Stage 6.7 final: `npx playwright install chromium` failed with `ECONNRESET` / TLS reset on `cdn.playwright.dev`. DNS resolves and TCP 443 opens; the TLS handshake is reset. npm registry is reachable.
- Per D3, **no install or download was attempted in this continuation.** No mirror, no alternative source.

## Browser spec runs (isolated, fresh disposable DB per spec)

Runner: `docs/ui-ux-acceptance/evidence-stage6.7-final/run-spec-isolated.sh`. Each run sets `NODE_ENV=test`, `NIMKAT_E2E_FIXTURES=1`, and a fresh `NIMKAT_DATA_DIR`.

| Spec | Tests | Failed | Did not run | Exit | Cause | Log |
|---|---|---|---|---|---|---|
| `page-editor.spec.ts` | 9 | 6 | 3 | 1 | `browserType.launch` missing executable; then `beforeAll` 429 cascade (see migration report) | `browser-runs/23-spec-page-editor-after-fix.log` |
| `remaining-flows.spec.ts` | 3 | 3 | 0 | 1 | `browserType.launch` missing executable | `browser-runs/24-spec-remaining-flows.log` |
| `zz-next-modules.spec.ts` | 3 | 3 | 0 | 1 | `browserType.launch` missing executable | `browser-runs/24-spec-zz-next-modules.log` |
| `zz-operations.spec.ts` | 1 | 1 | 0 | 1 | `browserType.launch` missing executable | `browser-runs/24-spec-zz-operations.log` |
| Full suite (51) | — | — | — | — | Not run; would fail identically without a browser | — |

Totals for the four migrated specs: **16 tests, 13 failed at launch, 3 did not run, 0 passed.**

None of these is a product or assertion failure. They show only that the browser is missing.

## Live HTTP smoke (not browser E2E)

From Stage 6.7 final, on the disposable API: before approval, fixture teacher, quote, and SSR page return 404; after real admin approval, they return 200; demo teacher 1 and demo class 5 return 404. This is HTTP evidence only and is not counted as browser E2E.

## Owner proposal (D3: separate approval needed)

To run browser E2E, the owner must explicitly approve this exact action:

1. Install Playwright's pinned Chromium with the repository's existing Playwright 1.64.1, using `npx playwright install chromium` in `frontend/`, into the default cache `/home/user/.cache/ms-playwright/`.
2. Source: `cdn.playwright.dev` (Playwright's default). Only this source. No mirror, no third-party binary.
3. No lockfile or dependency change. No system package installation. No change to repository files.
4. Afterwards run each spec in isolation with `run-spec-isolated.sh`, then the full 51-test suite, and record results in a new report.

Risk: the earlier TLS reset may persist. If so, the install fails and the stage stays BLOCKED. Nothing else would change.

## Classification

- Blocked: browser install; all browser E2E.
- Tested-failed: the four migrated specs (launch, not assertion).
- Not-run: full 51-test suite in browser.
