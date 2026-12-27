# STAGE 6.1 — Default Admin Account and Secure Bootstrap

Result: **Code fixed and tested. Production data action still required from the owner.**

## Finding (from Stage 5, verified again)
`backend/src/db.js` created an admin with mobile `09120000000` on every startup, regardless of environment. On a disposable database, OTP login returned `role: admin`.

## Changes
| Change | File | Effect |
|---|---|---|
| Fixed-number admin fixture only outside production | `backend/src/db.js` | `NODE_ENV=production` creates no admin. Dev/test still get the placeholder (unchanged). |
| Placeholder deny-list `09120000000`, `…001`, `…002`, `…003` | `backend/src/modules/auth/default-accounts.js` (new) | In production: OTP request and verify refused with `403 ACCOUNT_BLOCKED` before any OTP row or SMS. |
| Existing sessions of placeholder users refused | `backend/src/modules/auth/index.js` (`auth` middleware, `/auth/me`) | Old cookies stop working in production; `/auth/me` returns no user. |
| Operator-run bootstrap (issue, then consume) | `backend/scripts/bootstrap-admin.js` (new) | First real admin only. |
| Read-only account audit | `backend/scripts/audit-accounts.js` (new) | Lists legacy teacher, parent, and admin rows with masked mobiles. Opens DB read-only. |

No row is deleted. No destructive migration.

## Bootstrap design (as implemented)
- No HTTP endpoint. Requires shell access to the server (`NIMKAT_DATA_DIR`).
- `issue --mobile 09…`: refuses placeholder or malformed numbers; refuses if a real (non-placeholder) admin exists; refuses after completion. Prints a random 24-byte token once. Stores only its SHA-256 with a 15-minute expiry. Replaces any earlier outstanding token.
- `consume --token …`: constant-time hash comparison; refuses expired, mismatched, or already-used tokens. Atomic single-use claim. Creates the admin (or promotes the existing user with that mobile). Marks bootstrap completed permanently.
- The admin still signs in with a real OTP. No password is created. The CLI sends no SMS.
- Audit events: `admin.bootstrap.issued`, `admin.bootstrap.rejected`, `admin.bootstrap.completed` (the mobile is not stored in audit metadata).

## Deviations from the roadmap (owner decision)
1. **Token mechanism:** a CLI-issued, hashed, expiring token, not a server session token. This is simpler, and it has no network surface. The NGL lineage (`refs/stage5/heads/arena/a0252607-nimkat`, `backend/src/modules/auth/bootstrap.js`) uses a different design (session token consumed on first use, disabled once SMS is configured). Choose one before release (see STAGE6-SOURCE-INTEGRATION-NGL.md).
2. **Closure condition:** the roadmap asks that bootstrap close once real authentication is active. The code closes it when a real admin exists or bootstrap completed. It does **not** check whether SMS is configured. Adding that check is an owner decision.

## Remaining risk (action required)
- Existing production databases may already contain the row `id=10, mobile 09120000000, role admin` (from the old seed). The deny-list blocks its login and sessions, but the row still exists with admin role. **Owner action:** run `node scripts/audit-accounts.js` (read-only) on the production copy, then decide: demote the row to `student`, or delete it under a documented data action.
- Production seed still inserts placeholder users 1–3 (student, teacher, parent) when `teachers` is empty. Login refuses them. Stage 7.5 separates fixtures from production bootstrap.

## Tests (new, real code paths)
`backend/tests/stage6-bootstrap.test.js` — 7 tests, all pass:
1. Fresh production DB: no placeholder admin, no admin role at all.
2. Development DB: placeholder admin still present (dev behaviour preserved).
3. Production OTP: placeholder refused (403, no SMS, no OTP row); normal account signs in (positive control).
4. Old placeholder session works before the flag flips, is refused after; `/auth/me` hides the user; a normal student session still works.
5. Bootstrap lifecycle: token printed once, only hash stored, wrong token refused, single use, re-issue refused after completion, audit sequence exact, mobile not in audit.
6. Refuses placeholder and malformed numbers; closed when a real admin exists; expired token refused.
7. Audit script reports the legacy accounts, masks mobiles, leaves the DB file byte-identical.

**Not covered:** a real process restart against a database that already contains the old `09120000000` admin row. The flag-flip test (4) simulates this in-process; the owner should verify on a production copy.
