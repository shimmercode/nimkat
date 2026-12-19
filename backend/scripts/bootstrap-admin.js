/* Offline/operator CLI only — never expose as a web endpoint.
   Local server use only: run on the machine that holds the database, with backend/.env loaded:
     set -a; . ./.env; set +a
     node scripts/bootstrap-admin.js issue    # one-time admin session (pre-Kavenegar setup)
     node scripts/bootstrap-admin.js status   # state only, never prints secrets
   `issue` writes the cookie values to NIMKAT_DATA_DIR/bootstrap.json (mode 600, this server only).
   Nothing secret is ever printed or logged. Once SMS/Kavenegar is configured, `issue`
   refuses permanently — the mechanism disables itself after a successful setup. */
if (!process.env.NIMKAT_DATA_DIR) {
  console.error('NIMKAT_DATA_DIR is not set — load backend/.env first: set -a; . ./.env; set +a');
  process.exit(1);
}
const db = require('../src/db');
const B = require('../src/modules/auth/bootstrap');
const { settingsStore } = require('../src/modules/settings/store');

const command = process.argv[2] || 'issue';
try {
  if (command === 'status') {
    const state = B.readState();
    process.stdout.write(`${JSON.stringify(state
      ? { state: state.state, userId: state.userId, issuedAt: state.issuedAt, accessExpires: state.accessExpires || null, consumedAt: state.consumedAt || null, hasPendingCookieValues: Boolean(state.cookies) }
      : { state: 'never-issued' })}\n`);
    process.exit(0);
  }
  if (command !== 'issue') throw new Error('Usage: node scripts/bootstrap-admin.js issue|status');
  const smsEnabled = settingsStore(db).get('sms').config.enabled === true;
  const stdoutLog = console.log;
  console.log = (...args) => console.error(...args); // event lines → stderr; stdout stays pure JSON
  let result;
  try {
    result = B.issue({ db, smsEnabled });
  } finally {
    console.log = stdoutLog;
  }
  process.stdout.write(`${JSON.stringify({
    ok: true,
    file: result.file,
    accessExpires: new Date(result.accessExpires).toISOString(),
    note: 'Cookie values exist only in that file on this server — never copy them into chat, tickets, logs or git. In the browser DevTools (Cookies on https://mynimkat.com) set: nk_access (path=/api, HttpOnly, Secure), nk_refresh (path=/api/auth, HttpOnly, Secure), nk_csrf (path=/, Secure). Then open the admin panel, configure Kavenegar, change the seeded admin number — after that `issue` refuses forever (one-time mechanism is over).',
  }, null, 2)}\n`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
