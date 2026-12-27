# Regression Results

Latest run (after StudentHome and Field.jsx changes in this stage):

| Check | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` (frontend) | PASS (exit 0) |
| Unit tests | `npx vitest run` | PASS — 6 files, 24 tests |
| Production build | `npm run build` (next build --webpack) | PASS (exit 0) |
| Lockfile | `package-lock.json` | Reverted to committed version after `npm install` (not part of this change) |
| Backend tests | not run | NOT RUN — backend changes: none in this stage |
| Browser E2E / visual | Playwright | BLOCKED (Chromium unavailable) |

Backend contracts verified by code read (not by test) in this stage:
- `POST /api/wallet/charge` requires `amount` (integer ≥ 10000) and `idempotencyKey` (`/^[a-zA-Z0-9_-]{16,100}$/`); returns `{payment}` with `redirectUrl` when pending.
- `POST /api/classroom/:id/join` requires an occurrence id; returns `{url}` on a skyroom.online URL; enforces the 15-minute window.
- `GET /api/panel/overview` returns `upcoming`, `notifications`, `profileCompletion`, `wallet`, `club`.
- `GET /api/club/academic` returns `reports[]` with `average` and `created_at`.

Security/privacy: no backend code changed. Wallet money still flows only through the server payment intent; the client no longer edits the balance. No public page changed.

---
## Stage 3 regression run
| Check | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npx vitest run` | PASS — 24/24 |
| `npm run build` | PASS |
| Backend tests | NOT RUN — backend code unchanged in stage 3 |
| Backend contract tests for changed endpoints | NOT RUN — contracts verified by code read only (see below) |
| Browser / visual | BLOCKED (Chromium unavailable; not re-attempted) |

Contracts verified by code read (not by test):
- `GET /api/teacher/application` → `{application}` with `teacher_id`, `status`.
- `GET /api/earnings` → `{teacherBalance (toman), affiliateBalance, terms, earnings[] (rial)}`.
- `GET /api/teachers/:id/reviews` → `{reviews[], hasMore, summary{count, average}}`; requires approved teacher.
- `POST /api/teacher/course-requests` → `{ok, status}`; 403 when teacher profile not linked.
- `POST /api/classroom/:id/join` → `{url}`; 409 outside window; 422 for in-person.
Security: no backend change; reviews endpoint remains published-only; no bank identifier is shown.


---
## Stage 4 — regression results

Environment fix: `backend/node_modules` was absent. `npm ci` initially failed because node-gyp tried to download Node headers from nodejs.org (not an allowed host). It succeeded with `npm_config_nodedir=/usr/local`, which uses the local Node headers. The lockfile was not changed.

| Check | Command | Result |
|---|---|---|
| Backend baseline before Stage 4 changes | `npm test` in backend | 118 / 118 pass |
| Backend stage-4 contracts | `node --test tests/stage4-contracts.test.js` | 11 / 11 pass |
| Backend full suite after changes | `npm test` in backend | **129 / 129 pass** (0 fail) |
| Frontend typecheck | `npx tsc --noEmit` | exit 0 |
| Frontend unit tests | `npx vitest run` | 6 files, **24 / 24 pass** |
| Frontend production build | `npm run build` | exit 0 (all routes compiled) |
| Lockfile hygiene | `git status` | `frontend/package-lock.json` reverted after npm runs; not in diff |

Notes:
- Stage-4 test file uses an OS temp directory, deleted after the run. No repository data is created. A stray `backend/data/` directory created by an earlier `require` was removed (it is git-ignored and held a dev database and settings key).
- Browser-based regression: BLOCKED (no browser runtime).
