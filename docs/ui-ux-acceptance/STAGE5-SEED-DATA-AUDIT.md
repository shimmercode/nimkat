# STAGE 5 — Login Claims and Seed Data Audit

## 1. Login-page statistics (12,400 / 350 / 4.8)
- **Source search:** the figures appear in `frontend/src/views/Login.jsx` (hardcoded), `frontend/src/blocks/home-blocks-1.jsx:124,238,322` and `home-blocks-2.jsx:347` (public home page). No backend endpoint, database query, or config supplies them. No authoritative source exists in the repository.
- **Action taken:** `Login.jsx` figures replaced with three neutral, code-verifiable statements (same markup and styles):
  - "ورود با کد یک‌بار مصرف" / "بدون رمز عبور ثابت" — OTP login; auth module has no password path (grep confirmed, 0 matches).
  - "پنل جدا برای شاگرد، استاد و والد" / "دسترسی هر نقش مطابق سطح تأیید آن".
  - "پرونده تدریس با بررسی مدیر" / "تا تأیید، نقش استاد فعال نمی‌شود" — matches the Stage 5 approval rule.
- **Not changed:** public home page figures (`home-blocks-*.jsx`). These are on a public page that is out of redesign scope and must not be modified in this stage. **Owner decision required**: remove or source these figures on the public home page.

## 2. Seed timing and production exposure
Verified on a **disposable database** (temporary `NIMKAT_DATA_DIR`, removed afterward):

| Item | Result |
|---|---|
| Teachers seeded | 7 (runs when `teachers` is empty, `db.js` ~line 163) |
| Classes seeded | 5 |
| Legacy `reviews` seeded | 3 |
| Users | 4 (see below) |
| Approved `teacher_accounts` | 0 |
| `survey_publications` | 0 |

### CRITICAL: predictable admin account created on every startup
`backend/src/db.js` ~line 164 runs **unconditionally** (not gated by seed, environment, or fixture flag):
`INSERT OR IGNORE INTO users (id, mobile, …) VALUES (10, '09120000000', 'مدیر نیمکت', 'admin', …)`

**Verified on a disposable DB:** OTP request then verify for `09120000000` returned `200` and `role: "admin"`. In production, the OTP is delivered by SMS to that number. Whoever controls `09120000000` obtains an admin session. The number is a placeholder that is also shown as an example in public forms (`frontend/src/app/(public)/contact/page.tsx:135`, `ClassesSearch.jsx:1041`).

Also seeded with predictable numbers: student `09120000001`, teacher `09120000002`, parent `09120000003` (`db.js` 173–175). Same class of risk for those roles.

**Status: BLOCKED — production-exposure risk.** Not changed in this stage because (a) an existing production row cannot be removed without an owner-approved data action, and (b) disabling the bootstrap without a replacement admin path could lock out the operator.

### Other seed exposure
- Seed sample teachers and classes appear as real catalogue data when the database is empty. The same is true for the legacy `reviews` rows. None of these are labelled as sample data in the UI.
- Public review summaries are computed from survey data (empty on this seed), so the 3 legacy seeded reviews do not feed the public review API. Confirmed by code: `education/reviews.js` reads `survey_publications`/`loyalty_surveys`.

## 3. Recommended fresh-install strategy (for owner approval, not implemented)
1. Split **dev fixtures** (teachers, classes, sample reviews, demo users) from **production bootstrap** (no fixed-number accounts). Gate fixtures behind an explicit flag such as `NIMKAT_DEV_FIXTURES=1`, default off.
2. Replace the fixed admin seed with a one-time bootstrap: an admin is created only by an operator command with a mobile number supplied at install time, never by a constant.
3. Before shipping, run an owner-approved read-only audit on the production database: list users with `mobile IN ('09120000000','09120000001','09120000002','09120000003')` and their last login; decide on disable or rotate. Do not delete rows automatically.
4. Test any seed change on a disposable database (as above) before deployment.

## 4. Changes made to data
None. No production data touched. No migration of user or financial data. The disposable databases were created with `mktemp` and deleted.
