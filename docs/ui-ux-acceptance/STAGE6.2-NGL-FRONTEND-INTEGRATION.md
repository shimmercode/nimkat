# STAGE 6.2 — NGL frontend integration

## Integration map (component level)

| Area | Source | Action | Status |
|---|---|---|---|
| NGL pages `app/(game)/*` (league home, games, game detail, play, duel, leaderboard, missions, profile) | NGL reference `refs/stage5/heads/arena/a0252607-nimkat` | Copied (hash-verified against reference) | implemented |
| `app/(game)/layout.tsx` (imports `league.css`) | NGL reference | Copied | implemented; static inspection |
| `app/(admin)/admin/games/page.tsx` | NGL reference | Copied | implemented |
| `views/league/*` (15 files), `views/GameLeagueAdmin.jsx`, `styles/league.css` | NGL reference | Copied | implemented |
| `layouts/PanelLayout.jsx` | Main has uncommitted changes | **Edited minimally** (7 lines): `IconPlay` import; `/league` student-only item; `/admin/games` admin item; `visibleNav` filters `studentOnly` by `user.role === 'student'`. Main's nav changes preserved. | implemented; static inspection |
| `app/layout.tsx` | Main has uncommitted change (`kit.css` import) | **Not changed.** NGL styles are scoped by the `(game)` route-group layout, so the root layout needs nothing from NGL. The reference root layout is an older version and must not be copied (it would drop Main's head and font work). | static inspection |

Pre-edit copy of `PanelLayout.jsx`: `/tmp/s62/PanelLayout.before.jsx`. Full file list: `/tmp/s62/ngl-frontend-files.txt`.

## Automated checks (this branch)
- `tsc --noEmit`: exit 0.
- `vitest run`: 6 files, **24 / 24 pass**.
- `npm run build`: exit 0. Route table includes `/league`, `/league/duel`, `/league/games`, `/league/games/[gameId]`, `/league/leaderboard`, `/league/missions`, `/league/play/[sessionId]`, `/league/profile`, `/admin/games`.

## Runtime checks (partial)
- **Runtime verified (HTTP only):** the production server (`next start`) returns **200** for `/`, `/league`, `/league/games`, `/league/games/word`, `/league/leaderboard`, `/league/missions`, `/league/profile`, `/league/duel`, `/league/play/x`, `/admin/games`. The `/league` pages carry the NGL title. The server was then stopped.
- **Blocked:** browser-level verification of UI states, links, responsive layout and Student-only visibility. Playwright is installed, but its Chromium download fails in this sandbox (download host not on the allowed list). This is **blocked**, not passed.
- **Static inspection:** Student-only visibility of `/league` is implemented via `studentOnly` + `visibleNav`. Backend enforcement is independent and is what protects the data (see NGL-AUTHORIZATION).

## Not done / owner action required
- Browser verification of states and Student-only nav visibility. **Owner action required** (or run `npm run test:e2e` where a browser is available).
- No wallet, points, rank or history were fabricated. Real data comes only from the backend.

## Conflict status
No unsafe conflict was found. The one place where a whole-file copy would have overwritten Main's work (`app/layout.tsx`) was avoided; `PanelLayout.jsx` was patched, not replaced.
