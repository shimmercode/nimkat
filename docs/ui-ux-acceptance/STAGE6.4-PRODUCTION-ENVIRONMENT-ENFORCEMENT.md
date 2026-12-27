# STAGE 6.4 — PRODUCTION ENVIRONMENT ENFORCEMENT

Owner decision 4: `NODE_ENV=production` must be enforced in the real production runtime. Startup must fail safely when it is absent or invalid. Documentation must say so. **No VPS, Render service or production environment was inspected or changed, and this report does not claim that any live service is updated.**

## Implementation

- `backend/src/runtime-env.js` (new): `resolveRuntimeEnv`, `assertRuntimeEnv`. `SUPPORTED_MODES` = `production`, `development`, `test`.
- `backend/src/server.js`: calls `assertRuntimeEnv` on its first require, before `./db` is loaded. Previous file kept at `/tmp/s64/server.before64.js`.
- Refusal cases: unset, empty, `Production`, `prod`, `staging`, and any other value. A refusal exits with a `refusing to start` message and creates no database file.
- The fixture gate in `backend/src/db.js` (allow-list `development` and `test`) was **not changed**.

## Documentation

- `docs/deploy.md`: new section "Production runtime mode (Stage 6.4)". Covers the required variable, a systemd template fragment (a template, not installed), the fact that `backend/.env` is not loaded, fail-closed behaviour, accepted values, verification commands, and the disabled items in production. The start example now reads `NODE_ENV=production npm start`.
- `docs/release/FINAL-DEPLOYMENT-AND-ROLLBACK.md`: an added Stage 6.4 note under the backend variables. The original list is unchanged.
- `backend/.env.example`: `NODE_ENV` marked REQUIRED and local-only.
- `run-local.sh`: now starts the backend with `NODE_ENV=development`. Without this, the local helper would refuse to start. (`run-local.ps1` and `run-local.bat` already set development.)
- `backend/package.json` `dev` script: `NODE_ENV=development node --watch src/server.js`. Without this, `npm run dev` would refuse to start.

## Tests

- `backend/tests/stage6-4-production-env.test.js`: **9/9 pass**. Covers fresh production state (no fixtures), refusal for unset and invalid values, fixtures only in development and test, placeholder blocking and no dev OTP in production, no HTTP bootstrap route, development contrast, repeat-boot safety, and production secret validation.
- `backend/tests/stage6-bootstrap.test.js`: 12/12. The test that boots with fixtures now sets `NODE_ENV=test` and restores the prior value.
- `backend/tests/stage6-seed-policy.test.js`: 4/4. The unset-`NODE_ENV` test now expects a refused start with no database file.
- Mutation controls M13 (runtime-mode check removed), M14 (fixture allow-list widened to production) and M15 (unset `NODE_ENV` falls back to development): **3/3 CAUGHT** (`/tmp/s64/mut64b-results.txt`).

## Live startup checks (disposable data directories, local ports, closed afterwards)

| Case | Result |
|---|---|
| `npm start` with `NODE_ENV` unset | Exit 1: `refusing to start: NODE_ENV is not set`. No data directory created. |
| `NODE_ENV=production` with throwaway secrets, disposable data dir | Listens. `GET /api/teachers` → `{"teachers":[]}`. `GET /api/teachers/1` → 404. Placeholder mobile OTP request → `ACCOUNT_BLOCKED`. |
| `NODE_ENV=development`, disposable data dir | Listens. `GET /api/teachers` → `{"teachers":[]}` (no approvals, consistent with HIDE). |

The throwaway secret values were generated locally for the test run only. They are not production secrets and are not recorded in this report.

## Limits

- Startup enforcement was verified only in this sandbox against disposable data directories.
- Whether the live service has `NODE_ENV=production` set is **unknown to this stage** and must be confirmed by the operator in the service environment.
- Stage 6.4 did not access production data, a production database, Render, or the VPS.
