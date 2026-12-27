# STAGE 6.2 — Teacher and legacy account acceptance

No bulk demotion or deletion was performed. Every account keeps its row, role and application status.

## Matrix (automated-test verified, `backend/tests/stage6-2-teacher-legacy.test.js`, 6/6)

| Category | Onboarding | Earnings and withdrawals | Materials and revocation | Public listing |
|---|---|---|---|---|
| Approved teacher (profile 50) | reachable | allowed | allowed for owner | **listed**, rating 0 (no fabricated rating) |
| Pending teacher (profile 51) | reachable | refused until approved | refused until approved | **404** (hidden) |
| Rejected teacher (profile 52) | reachable | refused | refused | **404** (hidden) |
| Legacy teacher without application | reachable | refused | refused | per rule: hidden only if linked to a non-approved row |

Test names: 1 onboarding reachable for every category; 2 a teacher-only read route is open only to approved teachers (others get `TEACHER_NOT_APPROVED`); 3 withdrawals gated; 4 revocation gated; 5 no demo teacher listed for any category, real teacher listed; 6 every account keeps its row, role and status.

Note: `teacher_accounts.teacher_id` is UNIQUE, so each test account uses its own profile (50/51/52).

## Not verified
- Live production accounts: **blocked**. **Owner action required** to review the legacy-without-application accounts. Those profiles are not hidden by the current rule; the owner decides.
- Browser-level teacher UI: **blocked** (see NGL-FRONTEND-INTEGRATION).

## Owner decisions
1. Confirm that pending and rejected teacher profiles should be hidden publicly.
2. Decide the fate of unlinked legacy teacher profiles.
