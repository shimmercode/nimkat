# STAGE 6.5 — PRODUCTION ENVIRONMENT VERIFICATION

This report separates three things that must not be merged:

| Layer | Result | Basis |
|---|---|---|
| **Source enforcement** | **VERIFIED** | Code read, automated tests, and disposable runtime matrix |
| **Disposable runtime enforcement** | **VERIFIED** | Real `node src/server.js` processes with disposable directories and throwaway secrets |
| **Actual live service configuration** | **NOT VERIFIED — LIVE PRODUCTION NODE_ENV CONFIGURATION NOT PROVIDED** | No owner-provided evidence exists in the repository (see 5.3) |

No production VPS, Render service, production database, or production secret was accessed or changed. Production is **not** claimed to be configured by this report.

## 5.1 Repository-level verification (static)

| Check | Result | Evidence |
|---|---|---|
| Backend entry point | `backend/src/server.js` line 2 calls `assertRuntimeEnv` before `require('./db')` | file read |
| Startup validation | `backend/src/runtime-env.js`: unset, empty, and any value other than `production`/`development`/`test` refuse startup | file read; runtime matrix |
| `backend/package.json` | `start`: `node src/server.js` (no mode). `dev`: `NODE_ENV=development node --watch src/server.js`. `test`: `node --test tests/*.test.js` | file read |
| Production install docs | `docs/deploy.md` section "Production runtime mode (Stage 6.4)": required variable, fail-closed, verification commands | file read |
| Release deployment docs | `docs/release/FINAL-DEPLOYMENT-AND-ROLLBACK.md`: Stage 6.4 note under backend variables; original list kept | file read |
| `backend/.env.example` | `NODE_ENV=development` with comment: REQUIRED, example only, not loaded automatically | file read |
| Dockerfile and compose | Present only under `releases/nimkat-final-release/`: `Dockerfile.backend` sets `ENV NODE_ENV=production`; `docker-compose.yml` sets `NODE_ENV: production` for `backend` | file read (see finding F-2) |
| Tracked service or process-manager config | None found (no systemd unit, PM2 ecosystem, Procfile, or `render.yaml` tracked). `docs/deploy.md` contains a template, not an installed file | `git ls-files` search |
| Local development launchers | `run-local.sh` now runs backend with `NODE_ENV=development` (Stage 6.4). `run-local.ps1` and `run-local.bat` already set `development`. | file read |
| Every `NODE_ENV` mention in tracked files | 45 files. Application decisions use `=== 'production'`; the fixture gate uses an allow-list (`development`, `test`) | `git grep` |

### 5.1 checklist

1. **Production explicitly sets `NODE_ENV=production`** — Documented as required. Not enforced by any installed service file, because none is tracked. **Verified in source; live setting not verified.**
2. **Missing `NODE_ENV` refuses startup** — Verified (`runtime-env.js`; automated; disposable runtime).
3. **Invalid values refuse startup** — Verified for `Production`, `prod`, empty, and unset (disposable runtime). `staging` and other values covered by automated tests.
4. **`development` and `test` recognised only in intended contexts** — Verified: fixtures created only when `NODE_ENV` is exactly `development` or `test` (`db.js` allow-list, line 168). Launchers and `dev` script set `development` explicitly.
5. **Fixture creation cannot activate through implicit fallback** — Verified: unset and invalid values create no database and no fixture rows (runtime matrix). `db.js` `FIXTURES_ENABLED` is an exact-match allow-list.
6. **Production placeholder OTP identities remain blocked** — Verified live in disposable runtime: `09120000001` → `ACCOUNT_BLOCKED`.
7. **Development-only shortcuts cannot run in production** — Verified: no `devCode` in production responses (runtime matrix: `devcode_present=0`); development and test responses contain `devCode`.
8. **Local development commands still work** — Verified: `npm run dev` (explicit `development`) started, answered `/api/health` with 200, and stopped cleanly. `npm test` unaffected.

## 5.2 Disposable runtime verification

Method: `node src/server.js` processes, temporary directories under `/tmp/s65`, throwaway secrets generated per run (not recorded), local ports, all processes stopped afterwards. Evidence: `evidence-stage6.5/runtime-matrix.sh`, `runtime-matrix-output.txt`, and the repeat-boot fingerprint in this report.

| Case | Result |
|---|---|
| Production startup (`NODE_ENV=production`) | Listens. Health 200. Teachers `[]`. `/api/teachers/1` 404. Bootstrap route `/api/admin/bootstrap` 404. Placeholder OTP → `ACCOUNT_BLOCKED`. No `devCode`. |
| Startup with `NODE_ENV` unset | Refused: `refusing to start: NODE_ENV is not set`. Exit 1. No data directory or database file created. |
| Startup with empty `NODE_ENV` | Refused: `refusing to start: NODE_ENV is not set` (empty is treated as unset). Exit 1. No data directory created. |
| Startup with unsupported value `Production` | Refused: `NODE_ENV has an unsupported value`. Exit 1. No database. |
| Startup with unsupported value `prod` | Refused. Exit 1. No database. |
| Development (`NODE_ENV=development`) | Listens. Fixtures created: users 4, teachers 7, classes 5, coupons 1. `devCode` returned for OTP (dev shortcut, intended). |
| Test (`NODE_ENV=test`) | Listens. Same fixtures. `devCode` returned (test mode, intended). |

### Log and secret checks

- Throwaway `NIMKAT_SECRET` and `NIMKAT_SETTINGS_KEY` values were searched for in every production and development log: **0 occurrences** in each.
- Refusal messages name the variable but do not echo any secret.

### Repeat-boot safety (production)

Full row-count fingerprint of every table (SQLite read-only), three consecutive production boots on the same directory:

| Boot | Tables | Total rows | Non-zero tables |
|---|---|---|---|
| 1 | 113 | 12 | `blog_posts` 3, `chat_moderation_policy` 1, `chat_rooms` 1, `coupon_controls` 1, `data_migrations` 1, `game_config` 1, `loyalty_config` 1, `support_articles` 3 |
| 2 | 113 | 12 | identical |
| 3 | 113 | 12 | identical |

Interpretation of the 12 rows: they are product content and configuration, not fixtures. `blog_posts` (3) are editorial guides seeded by `backend/src/modules/blog/editorial.js`, and `support_articles` (3) are help articles seeded by `backend/src/modules/support/index.js`. Both seeds run unconditionally and are idempotent. `coupon_controls` (1) is the disabled MEHR05 control row. No user, teacher, class, booking, coupon, or money row exists in production.

**Clarification:** "production creates no demo accounts" is verified. "production has zero rows" is not the claim: it has the product content above.

## 5.3 Actual live service configuration

**Result: NOT VERIFIED — LIVE PRODUCTION NODE_ENV CONFIGURATION NOT PROVIDED**

What the repository contains and why it does not establish the live setting:

- `releases/nimkat-final-release/docker-compose.yml` sets `NODE_ENV: production` for `backend`, and `Dockerfile.backend` sets `ENV NODE_ENV=production`. These are generic release artifacts. They are not an owner-provided, redacted deployment configuration, and nothing ties them to the service that is running.
- `docs/deploy.md` and `docs/release/FINAL-DEPLOYMENT-AND-ROLLBACK.md` are documentation examples.
- No owner-supplied service environment, systemd unit, or process-manager record is tracked.

Therefore the live `NODE_ENV` value is **unknown** to this stage. The owner must confirm it in the service environment. Stage 6.5 did not request credentials and did not access the host.

## Finding F-2 (medium, owner decision): the release bundle does not contain the Stage 6.4 gate

- `releases/nimkat-final-release/` is a frozen copy of the application (last changed by commit `4901124`, "attach verified v1.10.0 assets").
- Its `backend/src/runtime-env.js` does not exist, and its `backend/src/server.js` does not call the gate.
- `diff -rq backend/src` against the working-tree `backend/src` reports 15 differing entries.
- Its Docker image hard-codes `NODE_ENV=production`, so it does not fall into development mode. But the Stage 6.4 gate (refusal of unset and invalid values, and the fixture allow-list ordering) is absent from that copy.
- This release copy is a historical deliverable. Stage 6.5 did not modify it, because modifying a release copy is a release action and is out of scope.

**Owner decision needed:** whether the release bundle should be rebuilt from the current backend, or whether the working-tree backend is the only deployable source.

## Summary

| Layer | Verified? |
|---|---|
| Source enforcement | **Yes** (working-tree backend) |
| Disposable runtime enforcement | **Yes** |
| Actual live configuration | **No — NOT VERIFIED — LIVE PRODUCTION NODE_ENV CONFIGURATION NOT PROVIDED** |
| Release bundle enforcement | **No — the bundle does not contain the gate (F-2)** |

Application of the production configuration is not claimed. The application now refuses to start without an explicit mode, but this does not show that production is configured.
