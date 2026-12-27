# STAGE 6.3 — NGL frontend end-to-end acceptance

Labels: **implemented** · **automated-test verified** · **runtime verified (HTTP)** · **render-verified (static markup, no browser)** · **browser verified** · **blocked** · **not run**

## Verdict for this section: BLOCKED

**Browser acceptance is BLOCKED.** No UI state, link, click, responsive layout, RTL rendering, console error or network failure has been verified in a real browser. The statements below are limited to what was actually run.

## 1. Why the browser is blocked

- Playwright 1.64.1 is installed (`frontend/node_modules`), but its Chromium binary is not installed. `npx playwright install chromium` fails with `Download failure` (the download host is outside the allowed outbound hosts).
- `~/.cache/ms-playwright` contains only an empty `.links` directory left by the failed download.
- No Chrome, Chromium or Firefox binary exists on the machine (filesystem search).
- No browser binary was downloaded from any other source. Doing so would fall outside the approved download sources, so it was not attempted.

## 2. Existing browser specs

`frontend/tests/e2e/*.spec.ts` (11 tracked files) contain **no NGL league specs**. The two files that match `league` (`remaining-flows.spec.ts`, `zz-operations.spec.ts`) refer to the club profile, not the league UI. NGL UI has never had browser coverage in this repository.

## 3. What was verified without a browser

| Check | Result | Label | Evidence |
|---|---|---|---|
| TypeScript typecheck | exit 0 | automated-test verified | `npx tsc --noEmit` |
| Unit tests | 7 files, **32 / 32** pass | automated-test verified | `npx vitest run` |
| Production build | exit 0; route table includes `/league`, `/league/duel`, `/league/games`, `/league/games/[gameId]`, `/league/leaderboard`, `/league/missions`, `/league/play/[sessionId]`, `/league/profile`, `/admin/games` | automated-test verified | `npm run build` |
| Production server, HTTP status | `/`, `/league`, `/league/games`, `/league/games/word`, `/league/leaderboard`, `/league/missions`, `/league/profile`, `/league/duel`, `/league/play/x`, `/admin/games` → 200; `/teachers/1` → 404 | runtime verified (HTTP only) | `next start` on the rebuilt tree |
| NGL title in league HTML | present on all `/league*` and `/admin/games` responses | runtime verified (HTTP only) | server HTML contains `لیگ بازی` |
| Nav visibility per role | 8 cases pass | **render-verified** (static markup via `react-dom/server`, router and auth stubbed) | `frontend/tests/unit/ngl-nav-visibility.test.ts` |

HTTP 200 does not show correct rendering, authentication or game behaviour. These rows are kept separate from the browser verdict.

### Render-verified navigation (`ngl-nav-visibility.test.ts`, 8 tests)

Renders the real `PanelLayout.jsx`. Checks the hrefs in the markup.
- Student on the student menu: `/league` present, `/admin/games` absent.
- Admin on the admin menu: `/admin/games` present, `/league` absent.
- Parent: neither.
- Teacher: neither.
- Unknown role on the student menu: no `/league`.
- Student who opens an admin URL: no `/admin/games` (added in this stage; see fix below).
- Admin on a non-admin path: no `/league`.
- Signed-out visitor: neither.

**Fix in this stage:** the `/admin/games` item previously appeared for any user on an `/admin` path, because the menu is chosen by path. It now has `adminOnly: true`, filtered by `user.role === 'admin'`. Mutations removing either role filter make the render tests fail (see regression report). Backend authorization was already enforcing the data boundary.

## 4. Route resolution and links

- Route files exist and build: `app/(game)/layout.tsx`, `app/(game)/league/*` (page, games, games/[gameId], play/[sessionId], duel, leaderboard, missions, profile), `app/(admin)/admin/games/page.tsx` (see the Stage 6.1 manifest for provenance; hashes in `STAGE6.3-PRESERVATION-MANIFEST.md`).
- Links: `PanelLayout.jsx` links `/league` (student) and `/admin/games` (admin). Other in-league links are **not verified** without a browser.

## 5. Not verified (browser required)

- Student login and league navigation (click-through).
- League landing, game listing, opening and playing each of the ten games (`memory, reaction, puzzle, word, logic, math, maze, pattern, duel, adventure`). **Tested: none in a browser. Backend tests cover all ten** (see `STAGE6.3-NGL-BACKEND-ACCEPTANCE.md`).
- Game completion and reward history display.
- Parent, teacher and admin login flows in a browser.
- Unauthorized direct navigation in a browser (backend returns 401/403 for the APIs; the rendered page behaviour is not verified).
- Loading, error, empty states and API failure rendering.
- Console errors and network failures.
- Responsive layout and RTL rendering.

## 6. Commands to run where a browser is available (owner action)

```
cd frontend
npx playwright install chromium   # on a machine that can download it
npm run test:e2e
```
A new NGL spec should be written against the list in section 5. It is not written here, because an unverified spec would be an unverified claim.

## 7. Integration guard (static)

- `app/layout.tsx`: not changed by the NGL port. Its only diff against HEAD is Main's `kit.css` line, which is preserved. NGL styles are imported by the `(game)` route-group layout (`app/(game)/layout.tsx` imports `styles/league.css`), so the root layout needs nothing from NGL. Static inspection.
- `PanelLayout.jsx`: Main's uncommitted changes preserved (badges removed, teacher and parent nav changes). NGL additions are limited to: the `IconPlay` import, the `/league` student-only item, the `/admin/games` admin-only item, and the `visibleNav` role filter. Static inspection plus render tests.
