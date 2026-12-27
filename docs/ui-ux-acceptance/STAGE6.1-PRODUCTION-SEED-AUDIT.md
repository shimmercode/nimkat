# Stage 6.1 — Production Seed Audit

## Pre-fix exposure (verified by reading `seed()` in `backend/src/db.js`)

The fixture seed ran whenever the `teachers` table was empty. A fresh production database would have received:

- placeholder users 1–3 (`09120000001`, `…002`, `…003`);
- a default administrator (id 10, `09120000000`);
- a sample teacher with fabricated "verified" credentials, rating 4.9 over 312 reviews;
- a wallet opening balance of 2,266,000 toman;
- a paid settlement;
- coupon `MEHR05` (5%), which is redeemable through the `coupons` table in `payments`;
- sample classes, reviews, chats, club data, and notifications.

## Fix in this stage

- `backend/src/db.js`: `FIXTURE_ENVS = ['development','test']`. The administrator row and the whole `seed()` run only when `FIXTURES_ENABLED`. An unset `NODE_ENV` creates no fixtures (fail-safe).
- Product configuration seeds stay ungated, as intended: support articles, editorial guides, the public community room, and loyalty defaults.
- Placeholder mobile numbers are refused at OTP and session checks (`auth/default-accounts.js`).

## Verification

| Check | Result | Level |
|---|---|---|
| Fresh production DB has no placeholder users, admin, sample teachers, classes, reviews, wallet opening row, settlements, or `MEHR05` | Automated: `stage6-seed-policy` "fresh production database…" passes | Automated test |
| Unset `NODE_ENV` creates no fixtures | Automated: `stage6-seed-policy` | Automated test |
| Development keeps fixtures (no regression) | Automated: `stage6-seed-policy` | Automated test |
| Legacy DB keeps every row when reopened in production and is not re-seeded | Automated: `stage6-seed-policy` "migration…" | Automated test |
| Fresh production DB built from the final code | Rebuilt this stage with `NODE_ENV=production` in `/tmp/s61/fresh-rebuild`: boot exit 0; audit shows zero users, zero placeholders, zero sessions, zero residue counts. Settings key and secret were throwaway values. | Runtime verified (disposable copy) |
| Read-only audit of fresh and migrated copies | `scripts/audit-accounts.js` on copies (`/tmp/s61/copy-fresh`, `/tmp/s61/copy-migrated`); exit 0 on both | Runtime verified (copies only) |

Migrated copy (development fixture seed plus relationship inserts) reports: 4 placeholder users (ids 1, 2, 3, 10), 1 administrator (id 10), 5 teachers, 3 parents, 3 active sessions, `MEHR05` count 1, opening wallet row 1, 3 settlements, 7 sample teacher rows, 5 sample classes, 3 sample reviews.

## Existing installs: what is handled and what is not

Handled (no data touched):
- Existing placeholder accounts are refused at OTP and session checks.
- Existing sessions held by placeholder accounts are refused.
- Legacy rows are preserved. Nothing is deleted or migrated destructively.

**Not handled. Owner decision required.**
- Coupon `MEHR05` remains redeemable on existing installs. The `coupons` table has no active flag, so disabling it would require deleting or altering a financial row. That is a destructive migration, which this stage does not perform.
- Placeholder user rows, the sample teacher rows, sample classes and reviews, the demo wallet opening row, and the three settlements remain in existing databases. They are inert for sign-in but are visible as data.
- The task asked for an explicit, auditable migration for existing installs. The only delivered tool is the read-only audit. A retirement migration would be destructive for financial rows, so it is blocked pending owner approval. I did not write or run one against any database.

## Finding outside the seed (not changed)

- `GET /api/teachers` (`backend/src/server.js`) reads every row of the `teachers` table with no approval filter. The approval gate lives in `teacher_accounts`. Whether legacy `teachers` rows should appear publicly is an owner decision. In a fresh production DB this table is empty.

## Production configuration required (not verified in production)

- `NIMKAT_SECRET` (≥32 characters) and `NIMKAT_SETTINGS_KEY` (64 hex characters) must be set by the owner. Production boot refuses to start without them.

## Status

- Implemented and automated-test verified: fixture gating, placeholder refusal, migration preservation.
- Runtime verified on disposable copies only: fresh production rebuild, audit.
- Blocked, owner action: `MEHR05` and existing demo rows on installs; public `teachers` listing; production secrets.
