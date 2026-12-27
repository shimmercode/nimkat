// Stage 6: fixed placeholder mobiles used by development fixtures. They must never authenticate in production.
// Enforced at OTP request, OTP verify, session middleware and /auth/me. Rows are NOT deleted (no destructive migration).
const DEFAULT_ACCOUNT_MOBILES = Object.freeze(['09120000000', '09120000001', '09120000002', '09120000003']);

function isDefaultAccountMobile(mobile) {
  return DEFAULT_ACCOUNT_MOBILES.includes(String(mobile || ''));
}

module.exports = { DEFAULT_ACCOUNT_MOBILES, isDefaultAccountMobile };
