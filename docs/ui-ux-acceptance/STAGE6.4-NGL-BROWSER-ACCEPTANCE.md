# STAGE 6.4 — NGL BROWSER ACCEPTANCE

## Status: BLOCKED — USABLE BROWSER RUNTIME UNAVAILABLE

No browser end-to-end test was run in this stage. The result is **not** browser E2E evidence.

## What was checked

1. `@playwright/test` 1.64.1 and `playwright-core` 1.64.1 are installed in `frontend/`.
2. `~/.cache/ms-playwright/` contains only an empty `.links` folder. No Chromium, Chrome, Firefox or headless-shell binary exists on the system (`which` and a filesystem search found none).
3. Stage 6.3 recorded that `npx playwright install chromium` failed with `Download failure`. The owner rules forbid downloading browser binaries from unapproved sources and forbid infrastructure changes to work around the limit. This stage did not retry the download.

## What this does NOT prove

The following are **not** browser acceptance. They are static, unit, server-rendered, or HTTP checks:

- Frontend unit tests (`frontend/tests/unit/*`, 35/35), including `ngl-nav-visibility.test.ts` (server-rendered markup) and `homepage-static-preservation.test.ts` (source-file reads).
- Backend API tests for NGL routes (`stage6-2-ngl-authorization`, `gameleague`, `gameleague-reconciliation`, `stage6-3-ngl-ownership`), which call the HTTP API without a browser.
- The production build (`npm run build`), which shows that the `/league*` and `/admin/games` routes compile. It does not render them in a browser.
- Live HTTP checks of the backend in development and production modes.

## Game coverage in the existing non-browser tests

All ten NGL games are in the catalog (memory, reaction, puzzle, word, logic, math, maze, pattern, duel, adventure). `gameleague.test.js` covers each one: the server validators replay the seven answer-based games (math, puzzle, word, logic, maze, reaction, pattern), the interactive memory flow, the adventure staged flow, and the duel flow. These tests check server behaviour through the API. They are not a user-visible browser check.

## Required to close this item

A usable browser runtime (installed through an approved channel) and a browser E2E run of the NGL flows for each role. Until then, the NGL browser acceptance stays **BLOCKED**.
