# Stage 6.7 — Browser Runtime Probe (Arena environment)

**Verdict for this probe: BLOCKED — no Playwright-compatible browser runtime is available in this Arena environment.**

Evidence: `evidence-stage6.7-final-closure/browser-runtime/` (01 inventory, 02 libraries/packages, 03 Playwright dry run and TLS).

## What was checked
- Arena tools: this agent's toolset has page fetching (text retrieval only), search, file, and shell tools. There is no browser automation, computer-use, or CDP-capable browser tool. `fetch_page` returns text and cannot be driven by Playwright.
- System binaries (PATH and filesystem search): no `chromium`, `chrome`, `google-chrome`, `chrome-headless-shell`, `headless_shell`, or Firefox. No Xvfb or xvfb-run. No flatpak or snap.
- Environment variables: no `PLAYWRIGHT_BROWSERS_PATH`, `CHROME*`, `CHROMIUM*`, or display variables set.
- Playwright cache `~/.cache/ms-playwright/`: contains only `.links`.
- CDP endpoints on loopback (9222, 9223, 9515, 4444): closed.
- System libraries required by headless Chromium (libnss3, libnspr4, libatk, libgbm, libasound, libxkbcommon, libxcomposite, libxdamage, libxrandr, libdrm, libcups): all missing.
- Local apt index: absent. `playwright install-deps` fails with `Unable to locate package libasound2` (apt-get exit 100).

## Official download path (Playwright 1.64.1, dry run)
- Browser: Chrome for Testing 156.0.8078.4 (chromium v1248), from `https://cdn.playwright.dev/builds/cft/...`.
- Headless shell: same version, same CDN.
- Diagnostic: DNS resolves, TCP 443 opens, TLS fails (`unexpected eof while reading`).
- The CDN route is blocked at TLS. Repeated retries were not made, and no mirror or alternate domain was used.

## Why this is a real limit
1. Without the CDN, there is no browser binary.
2. Even with the binary, its system libraries cannot be installed here: no apt index and no reachable apt source.
3. No other Playwright-compatible runtime exists in the environment. Third-party npm or PyPI packages that embed a Chromium binary were not used, because they are not an official source.

## Remaining options (outside this environment)
- An environment with TLS access to `cdn.playwright.dev` and working apt (or a preinstalled Chromium plus its libraries), where this same working tree and fixtures can be run with `frontend/scripts/run-e2e-isolated.sh`.
