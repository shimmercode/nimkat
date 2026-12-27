# STAGE 6.2 — NGL authorization

## Policy (implemented)
- **Player routes (15): student only.** Enforced with `...student` (`requireRole('student')`) in `backend/src/modules/gameleague/engine.js`.
- **Admin routes (5): administrator only.**
- Parent, teacher (approved, pending, legacy), editor and anonymous callers are denied on player routes.
- No reward can be earned by any non-student role.
- All ten games and the anti-cheat logic are preserved (`games.js`, `index.js` hash-verified unchanged).

## Route coverage
The matrix (`backend/tests/stage6-2-ngl-authorization.test.js`) derives the list from the Express router and asserts it matches exactly the **20 registered NGL routes**, none missing and none extra.

## Test results (automated-test verified, in-process HTTP server with real sessions)

**22 / 22 pass.** The earlier 404 result was a test harness bug (an extra `/api` prefix). It has been fixed and the matrix re-run.

- Tests 2–16: every player route denies every non-student role (parent, teacher-approved, teacher-pending, teacher-legacy, editor, admin, anonymous).
- Tests 17–21: every admin route denies every non-admin role.
- Test 22: an approved, pending and legacy teacher can earn nothing from NGL. The gate is the role, not the application status.

## Important caveat: the "editor" role does not exist
The matrix contains an `editor` category. Its actor is created by writing the raw string `'editor'` into the `users.role` column. **No editor role is defined anywhere in the backend** (`auth` and `requireRole` have none). The editor rows are therefore a trivial denial of a non-existent role. They do **not** evidence an editor policy.
**Owner action required:** decide whether an editor role is intended. If so, it needs its own policy and tests. Stage 6.2 did not invent one.

## Mutation check (automated)
Each control was removed in a disposable copy and the matching test was run:
- Player routes opened to all roles → 15 failures (test caught it).
- Wallet validator opened → test failed.
- Real-money flag enabled → test failed.
- Public listing shows demo teachers → test failed.
- Unapproved teacher profiles listed → test failed.
- A no-op control (unchanged code) → passed, as expected.

## Not verified
- Browser-level NGL pages: blocked (see NGL-FRONTEND-INTEGRATION).
