# STAGE 6.4 — ROLE AUTHORIZATION

Owner decision 3: the `editor` role is **NO**. It is treated as nonexistent. Unknown roles fail closed. `editor` does not appear as a product role in enums, middleware, migrations, guards, navigation, NGL matrices or onboarding.

## Implementation

- `backend/src/modules/auth/index.js`:
  - `SUPPORTED_ROLES` = `student`, `teacher`, `parent`, `admin`.
  - `auth()` returns 403 `FORBIDDEN` when the stored user's role is not in `SUPPORTED_ROLES`, after the user lookup.
  - `/api/auth/me` returns `user: null` for an unsupported role.
  - Previous file kept at `/tmp/s64/auth-index.before64.js`.
- Sign-up always assigns `student`. No request body can set a role (checked in code during this stage).
- The stored role is never rewritten. Login does not convert an unsupported role into a supported one.

## Repository search results

- `editor` appears in the **admin page-builder** feature only: the `/editor/*` admin routes, the `frontend/src/app/(admin)/editor/` folder, `frontend/src/views/EditorHome.jsx`, `frontend/src/editor/`, and the `editor-media` admin route. All are admin-only on the backend and frontend. None is a user role.
- `moderator` appears only as `chat_members.role`, a membership role inside a chat room. It is not a user role.

## Scope note for the owner (needs an explicit decision)

The decision says "no `editor` in … enums, middleware, … nav". The admin page-builder is named "editor" in its route paths and file names. Stage 6.4 **did not rename** these routes or files, because renaming would widen the scope. It is not a role, and access is admin-only. If the owner wants the page-builder path renamed, that is a separate decision.

## Tests

- `backend/tests/stage6-4-role-authorization.test.js`: **7/7 pass**.
  - Unsupported roles `editor` and `owner` are refused with FORBIDDEN on 19 protected routes.
  - `/api/auth/me` does not serve an `editor` session. This assertion failed on the first run (returned 200) and was fixed in `auth/index.js`.
  - An unsupported role cannot start an NGL game or claim a reward; no session is created.
  - Controls: admin keeps admin-only access; student keeps player access; parent and student are not granted admin tools.
  - The stored unsupported role is not converted.
- Earlier probe (before the fix) showed `editor` got 200 on `/club`. That is why the guard was added. The later test run shows the fixed behaviour.
- Mutation controls: M11 (middleware guard removed) CAUGHT by 2 failing tests; M12 (`/api/auth/me` guard removed) CAUGHT by 1 failing test (`/tmp/s64/mut64b-results.txt`).

## Stage 6.2 NGL authorization

`backend/tests/stage6-2-ngl-authorization.test.js` also passes in the full run.

## Verdict for this decision

Implemented and tested in the repository. **Not deployed.**
