# STAGE 6.7 — Browser Execution Results

## Status: BLOCKED — BROWSER RUNTIME UNAVAILABLE; INSTALLATION REQUIRES OWNER APPROVAL

| Item | Status | Evidence |
|---|---|---|
| Browser binary on PATH (chromium, chromium-browser, google-chrome, firefox, msedge) | inspected-only · none found | `evidence-stage6.7-continuation/browser-environment.txt` |
| Playwright browser cache | inspected-only · contains only `.links/` | same |
| Playwright version | inspected-only · 1.64.1 | same |
| Display | inspected-only · `DISPLAY` unset | same |
| Playwright package browser code | inspected-only · code present (`playwright-core/lib/server/chromium`), **no binary** | same |
| Browser execution of the four migrated specs | **not-run · blocked** | — |
| Browser execution of the full Playwright suite (51 tests) | **not-run · blocked** | — |
| Playwright listing (no execution) | tested-passed · 51 tests in 11 files | `playwright-list.txt` |

No download, install, or infrastructure change was attempted. The earlier Stage 6.3 download attempt failed for the same reason (the CDN is not on the allow-list).

## Installation proposal (for owner review — NOT executed)
**Required by Playwright 1.64.1 (`npx playwright install --dry-run chromium`, exit 0):**
| Component | Version | Download source | Install location |
|---|---|---|---|
| Chromium (Chrome for Testing) | 156.0.8078.4 (playwright chromium v1248) | `https://cdn.playwright.dev/builds/cft/156.0.8078.4/linux64/chrome-linux64.zip` | `~/.cache/ms-playwright/chromium-1248` |
| Chrome Headless Shell | 156.0.8078.4 (v1248) | `https://cdn.playwright.dev/builds/cft/156.0.8078.4/linux64/chrome-headless-shell-linux64.zip` | `~/.cache/ms-playwright/chromium_headless_shell-1248` |
| FFmpeg (for video/trace, optional for headless run) | v1013 | `https://cdn.playwright.dev/…/ffmpeg-linux.zip` (fallbacks: `playwright.download.prss.microsoft.com`, `cdn.playwright.dev`) | `~/.cache/ms-playwright/ffmpeg-1013` |

**Compatibility:** the browser build is the one Playwright 1.64.1 pins; no version is chosen by hand.
**Disk:** 18 GB free on `/` (checked). Exact archive sizes were not measured; the install is expected to be a few hundred MB. Not verified.
**Permissions:** user-level cache directory only; no system packages. Chromium on Linux may need OS shared libraries; **not checked** — if missing, a system package install would be a further, separate approval.
**Network change required:** `cdn.playwright.dev` (and optionally the Microsoft fallback host) must be added to the sandbox allow-list for the one-time download. The current allow-list is only GitHub, npm registry, and PyPI hosts.
**Alternative (no network change):** an owner-supplied Chromium binary via the existing `CHROMIUM_EXECUTABLE_PATH` setting (already read by `frontend/playwright.config.ts`), from a source the owner approves.
**Scope if approved:** install only the three components above; no change to the repository, lockfiles, or dependencies; no Stage 7 work.

## Consequence
Until one of the two options is approved, no spec in this repository has passed in a browser. The migrated specs are **code-migrated, type-checked, and listed**, not executed.

## Disposable application availability (HTTP-level, not browser)
- Backend ran on a temporary disposable DB and answered the public endpoints as recorded in the fixture report (tested-passed, HTTP-level).
- Frontend production build passed (`npm run build`, exit 0). The frontend dev server was not started because no browser can exercise it.
