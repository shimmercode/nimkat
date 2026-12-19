const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Database = require('better-sqlite3');
const express = require('express');
const register = require('../src/modules/auth');
const S = require('../src/modules/auth/security');
const B = require('../src/modules/auth/bootstrap');

/* One-time admin bootstrap: local-only issuance, consume-on-first-use,
   permanent disable once SMS is configured, rotation safety, no secrets in logs.
   The public OTP flow is untouched by design — these tests prove both. */

async function fixture(t) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-bootstrap-'));
  const previousDataDir = process.env.NIMKAT_DATA_DIR;
  process.env.NIMKAT_DATA_DIR = dataDir; // statePath() resolves it per call
  const db = new Database(':memory:');
  db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, mobile TEXT UNIQUE, name TEXT, role TEXT, subtitle TEXT, letter TEXT, status TEXT);
    CREATE TABLE otp (mobile TEXT PRIMARY KEY, code TEXT, expires_at INTEGER, attempts INTEGER, requested_at INTEGER DEFAULT 0);`);
  db.prepare("INSERT INTO users (id,mobile,name,role,subtitle,letter) VALUES (10,'09120000000','مدیر نیمکت','admin','','م')").run();
  let time = 1000000;
  const cfg = S.config({});
  const app = express();
  app.use(express.json());
  const { auth } = register(app, { db, config: cfg, now: () => time });
  app.get('/api/private', auth, (req, res) => res.json({ user: req.user }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    db.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
    if (previousDataDir === undefined) delete process.env.NIMKAT_DATA_DIR;
    else process.env.NIMKAT_DATA_DIR = previousDataDir;
  });
  const get = async (jar) => {
    const response = await fetch(origin + '/api/private', {
      headers: { Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') },
    });
    return { status: response.status, data: await response.json() };
  };
  const jarFromState = (state) => ({ nk_access: state.cookies.access, nk_refresh: state.cookies.refresh, nk_csrf: state.cookies.csrf });
  return { db, cfg, origin, get, jarFromState, now: () => time };
}

test('issue → first authenticated use consumes state (tokens stripped, event logged without secrets), session stays valid', async (t) => {
  const f = await fixture(t);
  const logged = [];
  const originalLog = console.log;
  console.log = (...args) => { logged.push(args.join(' ')); originalLog(...args); };
  let issued;
  try {
    issued = B.issue({ db: f.db, now: f.now() });
  } finally {
    console.log = originalLog;
  }
  const state = B.readState();
  assert.equal(state.state, 'issued');
  assert.equal(state.userId, 10);
  assert.equal(state.sessionId, issued.sessionId);
  assert.ok(state.cookies.access && state.cookies.refresh && state.cookies.csrf);
  assert.equal(new Set([state.cookies.access, state.cookies.refresh, state.cookies.csrf]).size, 3, 'all three tokens must be distinct');
  assert.notEqual(state.cookies.access, state.cookies.refresh);
  assert.equal(fs.statSync(B.statePath()).mode & 0o777, 0o600, 'state file must be mode 600');
  for (const line of logged) {
    for (const value of Object.values(state.cookies)) assert.ok(!line.includes(value), 'no cookie value may appear in logs');
  }

  const jar = f.jarFromState(state);
  const first = await f.get(jar);
  assert.equal(first.status, 200);
  assert.equal(first.data.user.role, 'admin');

  const consumed = B.readState();
  assert.equal(consumed.state, 'consumed');
  assert.equal(consumed.cookies, undefined, 'cookie values must be stripped after first use');
  assert.equal(consumed.sessionId, state.sessionId);
  assert.ok(consumed.consumedAt);

  const second = await f.get(jar); // consumption disables the mechanism, not the session
  assert.equal(second.status, 200);
  assert.equal(B.readState().state, 'consumed');
});

test('issue refuses once SMS is configured — mechanism permanently disabled after successful setup', async (t) => {
  const f = await fixture(t);
  assert.throws(() => B.issue({ db: f.db, now: f.now(), smsEnabled: true }), /BOOTSTRAP_DISABLED/);
  assert.equal(B.readState(), null, 'no state file may be created on refusal');
  assert.equal(f.db.prepare('SELECT COUNT(*) c FROM auth_sessions').get().c, 0, 'no session may be created on refusal');
});

test('re-issue after consumption rotates tokens and revokes the old session (recovery while SMS is still off)', async (t) => {
  const f = await fixture(t);
  B.issue({ db: f.db, now: f.now() });
  const firstState = B.readState();
  assert.equal((await f.get(f.jarFromState(firstState))).status, 200); // consume
  assert.equal(B.readState().state, 'consumed');

  B.issue({ db: f.db, now: f.now() }); // SMS still off → operator recovery allowed
  const newState = B.readState();
  assert.equal(newState.state, 'issued');
  assert.notEqual(newState.cookies.access, firstState.cookies.access, 'fresh random tokens on re-issue');

  const old = await f.get({ nk_access: firstState.cookies.access });
  assert.equal(old.status, 401, 'previous bootstrap session must be revoked on rotation');
  const fresh = await f.get(f.jarFromState(newState));
  assert.equal(fresh.status, 200);
});

test('re-issue while still issued (unconsumed) revokes the previous bootstrap session', async (t) => {
  const f = await fixture(t);
  B.issue({ db: f.db, now: f.now() });
  const first = B.readState(); // issued but never used
  B.issue({ db: f.db, now: f.now() });
  const second = B.readState();
  assert.equal(second.state, 'issued');
  assert.notEqual(second.sessionId, first.sessionId);
  assert.equal((await f.get(f.jarFromState(first))).status, 401, 'rotated-away session must be revoked');
  assert.equal((await f.get(f.jarFromState(second))).status, 200);
  assert.equal(B.readState().state, 'consumed', 'first use of the new session consumes it');
});

test('public OTP flow still issues normal sessions and bootstrap state stays untouched', async (t) => {
  const f = await fixture(t);
  B.issue({ db: f.db, now: f.now() });
  const origin = f.origin;
  // normal login through the public flow (development devCode path)
  const request = async (path, { method = 'POST', body, jar = {} } = {}) => {
    const response = await fetch(origin + path, {
      method,
      headers: { 'Content-Type': 'application/json', Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const next = { ...jar };
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const at = pair.indexOf('=');
      next[pair.slice(0, at)] = pair.slice(at + 1);
    }
    return { status: response.status, data: await response.json().catch(() => ({})), jar: next };
  };
  const otpRequest = await request('/api/auth/otp/request', { body: { mobile: '09125554433' } });
  assert.equal(otpRequest.status, 200);
  const verify = await request('/api/auth/otp/verify', { body: { mobile: '09125554433', code: otpRequest.data.devCode } });
  assert.equal(verify.status, 200);
  const me = await request('/api/auth/me', { method: 'GET', jar: verify.jar });
  assert.equal(me.status, 200);
  assert.ok(me.data.user, 'normal login must work independently of bootstrap');
  assert.equal(B.readState().state, 'issued', 'normal sessions must not consume bootstrap state');
  const state = B.readState();
  const bootstrapCall = await f.get(f.jarFromState(state));
  assert.equal(bootstrapCall.status, 200);
  assert.equal(B.readState().state, 'consumed');
});

test('issue refuses when no active admin exists', async (t) => {
  const f = await fixture(t);
  f.db.prepare("UPDATE users SET status='disabled' WHERE id=10").run();
  assert.throws(() => B.issue({ db: f.db, now: f.now() }), /ADMIN_REQUIRED/);
  assert.equal(B.readState(), null);
});
