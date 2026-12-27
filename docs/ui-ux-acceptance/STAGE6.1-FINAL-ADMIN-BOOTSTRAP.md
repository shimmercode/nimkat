# Stage 6.1 — Final Admin Bootstrap

Branch `arena/6dad5e75-nimkat`. Owner decisions in force: keep the CLI one-time bootstrap; do not adopt the NGL-lineage session-token bootstrap; issuance closes permanently after the first real administrator exists.

## Design (as implemented)

- Entry point: `backend/scripts/bootstrap-admin.js`, with `issue --mobile <num>` and `consume [--token-stdin]`. Consume also accepts a hidden TTY prompt when no stdin is supplied.
- `--token <value>` is refused on argv, with a stderr message. The token never appears in a process argument list.
- No HTTP route exists for issuance or consumption (automated test).
- Token: generated with a CSPRNG, stored only as SHA-256, expires after 15 minutes, single-use.
- Issue and consume checks run inside `BEGIN IMMEDIATE`. Rejections are returned as results, not thrown, so their audit row is committed.
- Re-issuing before completion invalidates the earlier token.
- Placeholder mobile numbers (deny-list in `auth/default-accounts.js`) are refused.
- Once a real administrator exists, issuance is closed permanently. This does not depend on SMS configuration.
- Placeholder accounts' sessions and OTP are refused in production, including sessions that existed before the change.

## Evidence

| Requirement | Evidence | Level |
|---|---|---|
| Operator-only (OS) execution, no HTTP route | `stage6-bootstrap`: "no HTTP route exists for it (operator OS access only)" | Automated test |
| Refuses token on argv, never echoes it | `stage6-bootstrap`: "token is refused as a command-line argument and is never echoed" (asserts the stderr message) | Automated test |
| Secure random tokens; re-issue invalidates earlier token | `stage6-bootstrap`: "tokens are random per issue and a re-issue ... invalidates" | Automated test |
| 15-minute expiry; refuses placeholders; closes after a real admin; refuses expired | `stage6-bootstrap`: "bootstrap refuses placeholder numbers, closes when a real admin exists, and rejects expired tokens" | Automated test |
| Single use; atomic under concurrency | `stage6-bootstrap`: "concurrent consume attempts with one token - exactly one succeeds". This test spawns four real `bootstrap-admin.js` processes, not in-process calls. | Automated test (multi-process) |
| SMS configured before issuance does not block bootstrap | `stage6-bootstrap`: "enabling SMS before issuance does not block bootstrap" (fixture now creates the real `service_settings` table) | Automated test |
| Persistent DB with legacy rows, full-process restart; placeholder sessions and OTP refused; closure holds; reissue and replay fail; plaintext token absent from DB, WAL, audit and logs | `stage6-restart`: real `node src/server.js` processes on one persistent data directory | Runtime verified (separate processes), 1 test, passing |
| Token not in DB/WAL | Restart test scans DB and WAL bytes for the UTF-8 token | Automated test, weak (see limitations) |
| Token not in audit or server logs | Restart test reads audit rows and captured server output, after closing the DB | Automated test |

Full backend suite: 204/204 passing, including the 13 bootstrap and restart tests (`npm test`, `docs/ui-ux-acceptance/STAGE6.1-REGRESSION.md`).

## Limitations (not claimed as proven)

- The hidden TTY prompt is not covered by any test. Only the stdin path is.
- The DB/WAL plaintext check is a UTF-8 byte scan. It does not prove absence in every SQLite page or freelist; it is a regression check, not a proof.
- Shell-history absence is a design property (the token is read from stdin or a TTY, never argv), not something a test can observe from inside the shell. Static inspection only.
- Restart test used throwaway `NIMKAT_SETTINGS_KEY` and `NIMKAT_SECRET` values in a disposable directory.

## Owner action required

- Supply real production values for `NIMKAT_SECRET` (≥32 chars) and `NIMKAT_SETTINGS_KEY` (64 hex). Production boot refuses to start without them. These were not available in this sandbox and were not invented for production.
- Decide whether the existing migrated installs' placeholder administrator row (id 10, when present) should be retired. See `STAGE6.1-PRODUCTION-SEED-AUDIT.md`.

## Status

- Implemented: yes. Automated-test verified: yes. Runtime verified (multi-process restart): yes, in a sandbox on a disposable DB. Production runtime: not verified (owner values unavailable).
