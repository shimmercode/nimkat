# STAGE 6.4 — OWNER DECISIONS (recorded exactly)

These four decisions are binding and final for Stage 6.4. They were not expanded or reinterpreted.

| # | Topic | Decision (owner wording, verbatim in substance) | Stage 6.4 implementation |
|---|---|---|---|
| 1 | Legacy teachers without an approval application | **HIDE.** Hide from public discovery and every public surface. Preserve records. No deletion. | `backend/src/legacy-data-migration.js` `hiddenTeacherIds`: a teacher is public only with an `approved` application in `teacher_accounts`. Applied to teacher list/detail, class list/detail, class schedule, quote/booking, availability and reviews. No rows are deleted. |
| 2 | Existing homepage static teacher content | **KEEP** unchanged (names, ratings, links, copy, layout, styling). Do not weaken backend rules to make a hidden link work. Add a regression or preservation check. | `frontend/src/views/Home.jsx` and `frontend/src/blocks/home-blocks-1.jsx` are byte-identical to `HEAD`. `frontend/tests/unit/homepage-static-preservation.test.ts` (3 tests) pins the approved names, ratings and links. Backend rules are not weakened. |
| 3 | Editor role | **NO.** Treat as nonexistent. Unknown roles fail closed. No `editor` in enums, middleware, migrations, guards, nav, NGL matrices or onboarding. | `SUPPORTED_ROLES` = student, teacher, parent, admin in `backend/src/modules/auth/index.js`. Any other stored role gets 403 FORBIDDEN from `auth()`; `/api/auth/me` returns `user: null`. See `STAGE6.4-ROLE-AUTHORIZATION.md` for the scope note on the admin page-builder. |
| 4 | Production runtime mode | **ENFORCE** `NODE_ENV=production` in the real production runtime. Fail safely when absent or invalid. Document in the production guide and startup docs. Do not claim VPS or service is updated. | `backend/src/runtime-env.js` plus a call in `backend/src/server.js` before `./db`. Unset, empty or unsupported values refuse to start. Documented in `docs/deploy.md`, `docs/release/FINAL-DEPLOYMENT-AND-ROLLBACK.md`, `backend/.env.example`. No live service was changed. |

## Recorded status

- Decision 1: implemented and tested in the repository. Not deployed.
- Decision 2: implemented as a preservation check. Not deployed.
- Decision 3: implemented as fail-closed code. Not deployed.
- Decision 4: implemented as a startup gate and documentation. **No VPS, Render service or production environment was inspected or changed.**

No additional product decision was made in this stage.
