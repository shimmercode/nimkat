/* Admin bootstrap — one-time, local-only, operator-driven.
   Design constraints (do not weaken):
   - No HTTP endpoint exists for this flow; issuance happens only via
     scripts/bootstrap-admin.js running on the server itself (local shell access).
   - The public OTP flow is untouched: this never creates an OTP and never bypasses
     public authentication.
   - Tokens are random per issuance (never fixed/predefined). The first authenticated
     use of the issued session consumes it: cookie values are stripped from disk and
     the event is logged without any secret.
   - scripts/bootstrap-admin.js additionally refuses to issue once SMS/Kavenegar is
     configured, which permanently disables the mechanism after a successful setup. */
const fs = require('node:fs');
const path = require('node:path');
const S = require('./security');

const statePath = () => path.join(
  process.env.NIMKAT_DATA_DIR || path.join(__dirname, '..', '..', '..', 'data'),
  'bootstrap.json'
);

function readState() {
  try {
    const value = JSON.parse(fs.readFileSync(statePath(), 'utf8'));
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null; // absent/unreadable → never issued (or unreadable by this process)
  }
}

function writeState(state) {
  const file = statePath();
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(tmp, file); // atomic replace; final file keeps mode 600
}

/* Creates one admin session with fresh random tokens and persists the one-time
   state. Throws when SMS is already configured (mechanism disabled after success)
   or when no active admin exists. Revokes any previous bootstrap session first,
   so at most one bootstrap session is alive at a time. */
function issue({ db, now = Date.now(), smsEnabled = false, accessMs = 24 * 60 * 60 * 1000, refreshMs = 7 * 24 * 60 * 60 * 1000 }) {
  if (smsEnabled) {
    throw new Error('BOOTSTRAP_DISABLED: پیامک پیکربندی شده است؛ مکانیزم bootstrap برای همیشه غیرفعال شد.');
  }
  const admins = db.prepare("SELECT * FROM users WHERE role='admin' ORDER BY id").all();
  const admin = admins.find((u) => u.status !== 'disabled');
  if (!admin) throw new Error('ADMIN_REQUIRED: مدیر فعالی وجود ندارد؛ ابتدا سرویس را یک‌بار بوت کنید.');
  const previous = readState();
  if (previous && previous.sessionId) {
    db.prepare('UPDATE auth_sessions SET revoked_at=? WHERE id=? AND revoked_at IS NULL').run(now, previous.sessionId);
  }
  const values = { access: S.random(), refresh: S.random(), csrf: S.random() };
  const sessionId = S.random();
  db.prepare('INSERT INTO auth_sessions (id,user_id,access_hash,access_expires,refresh_hash,csrf_hash,refresh_expires,created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(sessionId, admin.id, S.hash(values.access), now + accessMs, S.hash(values.refresh), S.hash(values.csrf), now + refreshMs, now);
  writeState({ state: 'issued', userId: admin.id, sessionId, issuedAt: now, accessExpires: now + accessMs, cookies: values });
  console.log(`[auth] admin-bootstrap issued user=${admin.id}`);
  return { userId: admin.id, sessionId, accessExpires: now + accessMs, file: statePath() };
}

/* Called from the session lookup on every authenticated request. Matches the
   issued session id (stable across refresh rotation); on first use it rewrites
   the state to `consumed` without the cookie values and logs the event. */
function consumeIfNeeded(session) {
  if (!session) return false;
  const state = readState();
  if (!state || state.state !== 'issued' || state.sessionId !== session.id) return false;
  writeState({ state: 'consumed', userId: state.userId, sessionId: state.sessionId, issuedAt: state.issuedAt, consumedAt: Date.now() });
  console.log('[auth] admin-bootstrap consumed');
  return true;
}

module.exports = { statePath, readState, writeState, issue, consumeIfNeeded };
