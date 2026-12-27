# Stage 6.7 Final Closure — Browser Installation Result

**Result: BLOCKED — OFFICIAL_BROWSER_CDN_EGRESS.**

No browser executable is available. No Playwright browser test has run in a browser in this stage.

## 1. Existing browsers (inspected)

No `chromium`, `chromium-browser`, `google-chrome`, `google-chrome-stable`, `chrome`, `chrome-headless-shell` or `headless_shell` on PATH; no filesystem match for Chrome/Chromium/headless-shell binaries outside `node_modules`; `~/.cache/ms-playwright/` holds only `.links`; `PLAYWRIGHT_BROWSERS_PATH` unset. Source: `evidence-stage6.7-final-closure/01-existing-browser-search.txt`.

## 2. Official source diagnostics (layered)

Source: `evidence-stage6.7-final-closure/02-cdn-diagnostics.txt`.

| Layer | Host | Result |
|---|---|---|
| DNS | `cdn.playwright.dev` | Resolves (Azure Front Door alias) |
| TCP 443 | `cdn.playwright.dev` | Opens |
| TLS | `cdn.playwright.dev` | Fails: `unexpected eof while reading` (openssl); `SSL_ERROR_SYSCALL` (curl) |
| Control | `registry.npmjs.org` | HTTP 200 |

So the TLS handshake to the official CDN is reset, while the npm registry works. This is an egress problem for the official CDN path specifically.

## 3. Official installation attempts

Playwright 1.64.1 (project pin, unchanged), target Chrome for Testing `156.0.8078.4` (Playwright chromium `v1248`), source `cdn.playwright.dev` only.

| Attempt | Command | Exit | Error |
|---|---|---|---|
| 1 | `npx playwright install chromium` (frontend) | 1 | `Failed to download Chrome for Testing 156.0.8078.4 (playwright chromium v1248)`, `Download failure, code=1` (`03-install-attempt-1.log`) |
| 2 (one limited retry, after 20 s) | same | 1 | `Client network socket disconnected before secure TLS connection was established` repeated; Playwright's internal retries also failed (`04-install-attempt-2-retry.log`) |

Stopped after the retry, as the directive requires. No mirror, alternate domain, third-party binary or repository change was attempted.

## 4. Launch probe

`05-browser-launch-probe.json`: `chromium.launch({headless:true})` →

`browserType.launch: Executable doesn't exist at /home/user/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell`

So the launch and close check could not be performed. Headless behaviour, executable version and Playwright compatibility could not be confirmed.

## 5. Classification

| Item | Class |
|---|---|
| Existing compatible browser | Not found |
| Official install | BLOCKED — OFFICIAL_BROWSER_CDN_EGRESS |
| Launch / close / headless check | Not-run (no executable) |
| OS dependency check | Not-run (install did not start) |

## 6. Required infrastructure (no re-approval needed)

The owner's earlier approval to install from `cdn.playwright.dev` in the Arena environment remains valid. What is missing is network access from this Arena sandbox to `cdn.playwright.dev` over TLS. Either:

- restore TLS egress from this environment to `cdn.playwright.dev`, then rerun the install, or
- run the browser test job in an environment that has official access to that CDN, and submit its sanitized logs.

Do not substitute a mirror or another domain.
