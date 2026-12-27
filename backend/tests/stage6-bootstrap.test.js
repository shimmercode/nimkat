// Stage 6.1 / 6.2: default-account removal, production deny-list, one-time admin bootstrap, read-only account audit.
// Synthetic numbers only; no SMS (in-memory sendOtp stub); disposable databases removed after each test.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync, spawn } = require('node:child_process');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Database = require('better-sqlite3');
const express = require('express');
const register = require('../src/modules/auth');
const S = require('../src/modules/auth/security');

const ROOT = path.join(__dirname, '..');
const DEFAULT_ADMIN = '09120000000';
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage6-'));
function cli(dir, args, env = {}) {
  return spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'bootstrap-admin.js'), ...args],
    { cwd: ROOT, env: { ...process.env, NIMKAT_DATA_DIR: dir, NODE_ENV: 'production', ...env }, encoding: 'utf8' });
}
function consumeStdin(dir, token) {
  // The secret travels on stdin only (never argv): see scripts/bootstrap-admin.js.
  return spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'bootstrap-admin.js'), 'consume', '--token-stdin'],
    { cwd: ROOT, env: { ...process.env, NIMKAT_DATA_DIR: dir, NODE_ENV: 'production' }, input: `${token}\n`, encoding: 'utf8' });
}
function dbAt(dir) { return new Database(path.join(dir, 'nimkat.db')); }
function requireDb(dir, nodeEnv) {
  return spawnSync(process.execPath, ['-e', "require('./src/db.js'); console.log('loaded')"],
    { cwd: ROOT, env: { ...process.env, NIMKAT_DATA_DIR: dir, NODE_ENV: nodeEnv, NIMKAT_AUTO_LISTEN: 'false' }, encoding: 'utf8' });
}

test('fresh production database creates no fixed-number admin account', () => {
  const dir = tmpDir();
  try {
    const r = requireDb(dir, 'production');
    assert.equal(r.status, 0, r.stderr);
    const db = dbAt(dir);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM users WHERE mobile=?").get(DEFAULT_ADMIN).n, 0);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM users WHERE role='admin'").get().n, 0);
    db.close();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('development database keeps the placeholder admin fixture (non-production only)', () => {
  const dir = tmpDir();
  try {
    assert.equal(requireDb(dir, 'development').status, 0);
    const db = dbAt(dir);
    assert.equal(db.prepare("SELECT role FROM users WHERE mobile=?").get(DEFAULT_ADMIN).role, 'admin');
    db.close();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// In-memory auth fixture with a live config object (cfg.production can be flipped to simulate a migrated deployment).
async function authFixture(t, env) {
  const db = new Database(':memory:');
  db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, mobile TEXT UNIQUE, name TEXT, role TEXT, subtitle TEXT, letter TEXT);
    CREATE TABLE otp (mobile TEXT PRIMARY KEY, code TEXT, expires_at INTEGER, attempts INTEGER);`);
  let time = 1000000;
  const config = S.config(env);
  const sent = [];
  const app = express(); app.use(express.json());
  const { auth } = register(app, { db, config, now: () => time, sendOtp: async (m, c) => { sent.push({ m, c }); } });
  app.get('/api/private', auth, (req, res) => res.json({ ok: true, user: req.user.id }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); db.close(); });
  const request = async (p, { method = 'GET', jar = {}, csrf = false, body } = {}) => {
    const headers = { 'Content-Type': 'application/json', Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') };
    if (csrf) headers['X-CSRF-Token'] = jar[S.CSRF];
    const r = await fetch(origin + '/api' + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const next = { ...jar };
    for (const c of r.headers.getSetCookie()) { const [pair] = c.split(';'); const at = pair.indexOf('='); next[pair.slice(0, at)] = pair.slice(at + 1); }
    return { status: r.status, data: await r.json(), jar: next };
  };
  return { db, config, sent, request, addUser: (mobile, role) => db.prepare('INSERT INTO users (mobile,name,role,subtitle,letter) VALUES (?,?,?,?,?)').run(mobile, 'آزمایشی', role, '', 'آ').lastInsertRowid };
}
const prodEnv = { NODE_ENV: 'production', NIMKAT_SECRET: 'x'.repeat(40), COOKIE_SECURE: 'true' };

test('production OTP: placeholder numbers are refused with no SMS and no OTP row; a normal account still signs in', async (t) => {
  const f = await authFixture(t, prodEnv);
  f.addUser(DEFAULT_ADMIN, 'admin');
  const blocked = await f.request('/auth/otp/request', { method: 'POST', body: { mobile: DEFAULT_ADMIN } });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.code, 'ACCOUNT_BLOCKED');
  assert.equal(f.sent.length, 0, 'no SMS sent to a placeholder number');
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM otp').get().n, 0);
  assert.equal((await f.request('/auth/otp/verify', { method: 'POST', body: { mobile: DEFAULT_ADMIN, code: '12345' } })).status, 403);

  f.addUser('09125550001', 'student');
  const ok = await f.request('/auth/otp/request', { method: 'POST', body: { mobile: '09125550001' } });
  assert.equal(ok.status, 200);
  assert.equal(f.sent.length, 1);
  const verified = await f.request('/auth/otp/verify', { method: 'POST', body: { mobile: '09125550001', code: f.sent[0].c } });
  assert.equal(verified.status, 200, 'positive control: a real account signs in');
  assert.equal(verified.data.user.role, 'student');
});

test('a session held by a placeholder admin from before the change is refused after production is enabled', async (t) => {
  const f = await authFixture(t, { NODE_ENV: 'development' });
  f.addUser(DEFAULT_ADMIN, 'admin');
  f.addUser('09125550002', 'student');
  // Log in as the placeholder admin and as a normal student while still non-production.
  const adminReq = await f.request('/auth/otp/request', { method: 'POST', body: { mobile: DEFAULT_ADMIN } });
  assert.equal(adminReq.status, 200);
  const adminVer = await f.request('/auth/otp/verify', { method: 'POST', body: { mobile: DEFAULT_ADMIN, code: adminReq.data.devCode } });
  assert.equal(adminVer.status, 200);
  const adminJar = adminVer.jar;
  const stuReq = await f.request('/auth/otp/request', { method: 'POST', body: { mobile: '09125550002' } });
  const stuVer = await f.request('/auth/otp/verify', { method: 'POST', body: { mobile: '09125550002', code: stuReq.data.devCode } });
  const stuJar = stuVer.jar;
  assert.equal((await f.request('/private', { jar: adminJar })).status, 200, 'pre-change: placeholder session works');

  // Enable production behaviour on the same live config (simulates deploying the fixed code over an old DB).
  f.config.production = true;
  const denied = await f.request('/private', { jar: adminJar });
  assert.equal(denied.status, 401, 'old placeholder session is refused in production');
  assert.equal((await f.request('/auth/me', { jar: adminJar })).data.user, null, '/auth/me hides the placeholder user');
  assert.equal((await f.request('/private', { jar: stuJar })).status, 200, 'normal student session still works');
});

test('admin bootstrap: issue -> consume creates one admin, token is single-use, then the bootstrap is closed', () => {
  const dir = tmpDir();
  try {
    assert.equal(requireDb(dir, 'production').status, 0);
    const issued = cli(dir, ['issue', '--mobile', '09121230001']);
    assert.equal(issued.status, 0, issued.stderr);
    const token = issued.stdout.split('\n').find((l) => l.length >= 30 && !l.includes(' '));
    assert.ok(token, 'token printed once');
    const db = dbAt(dir);
    const stored = db.prepare("SELECT token_hash FROM admin_bootstrap WHERE id='admin'").get();
    assert.ok(!JSON.stringify(stored).includes(token), 'only the hash is stored');
    db.close();

    assert.equal(consumeStdin(dir, 'wrong-token-value-0000').status, 1, 'wrong token refused');
    const ok = consumeStdin(dir, token);
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(consumeStdin(dir, token).status, 1, 'token cannot be reused');
    assert.equal(cli(dir, ['issue', '--mobile', '09121230002']).status, 1, 'bootstrap cannot be re-issued after completion');

    const check = dbAt(dir);
    assert.equal(check.prepare("SELECT role FROM users WHERE mobile='09121230001'").get().role, 'admin');
    assert.equal(check.prepare("SELECT COUNT(*) n FROM users WHERE role='admin'").get().n, 1);
    const actions = check.prepare("SELECT action FROM audit_events ORDER BY id").all().map((r) => r.action);
    assert.deepEqual(actions, ['admin.bootstrap.issued', 'admin.bootstrap.rejected', 'admin.bootstrap.completed']);
    assert.ok(!check.prepare('SELECT metadata FROM audit_events').all().some((r) => r.metadata.includes('09121230001')), 'audit does not store the mobile');
    check.close();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('bootstrap refuses placeholder numbers, closes when a real admin exists, and rejects expired tokens', () => {
  const dir = tmpDir();
  try {
    assert.equal(requireDb(dir, 'production').status, 0);
    assert.equal(cli(dir, ['issue', '--mobile', DEFAULT_ADMIN]).status, 1, 'placeholder number refused');
    assert.equal(cli(dir, ['issue', '--mobile', '0912abc']).status, 1, 'malformed mobile refused');

    const db = dbAt(dir);
    db.prepare("INSERT INTO users (mobile,name,role,subtitle,letter) VALUES ('09129990000','مدیر واقعی','admin','','م')").run();
    db.close();
    assert.equal(cli(dir, ['issue', '--mobile', '09121230003']).status, 1, 'closed once a real admin exists');

    const db2 = dbAt(dir);
    db2.prepare("UPDATE users SET role='student' WHERE mobile='09129990000'").run();
    db2.close();
    const issued = cli(dir, ['issue', '--mobile', '09121230004']);
    assert.equal(issued.status, 0, issued.stderr);
    const token = issued.stdout.split('\n').find((l) => l.length >= 30 && !l.includes(' '));
    const db3 = dbAt(dir);
    db3.prepare("UPDATE admin_bootstrap SET expires_at=? WHERE id='admin'").run(Date.now() - 1000);
    db3.close();
    assert.equal(consumeStdin(dir, token).status, 1, 'expired token refused');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('read-only audit: fresh production database has no placeholder rows; a migrated database with legacy rows reports them, and the file is unchanged', () => {
  const dir = tmpDir();
  try {
    assert.equal(requireDb(dir, 'production').status, 0);
    const db = dbAt(dir);
    db.prepare("INSERT INTO users (mobile,name,role,subtitle,letter) VALUES ('09127770001','قدیمی','teacher','','ق')").run();
    db.prepare("INSERT INTO users (mobile,name,role,subtitle,letter) VALUES ('09127770002','والد','parent','','و')").run();
    db.close();
    const file = path.join(dir, 'nimkat.db');
    const before = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'audit-accounts.js')], { cwd: ROOT, env: { ...process.env, NIMKAT_DATA_DIR: dir }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const report = JSON.parse(r.stdout);
    // Stage 6.1 seed policy: a fresh production database creates no placeholder identities at all.
    assert.equal(report.default_placeholder_accounts.length, 0, 'fresh production DB has no placeholder accounts');
    assert.equal(report.teacher_role_without_approval.length, 1, 'inserted teacher without application is reported');
    assert.equal(report.teacher_role_without_approval[0].application_status, 'none');
    assert.equal(report.parent_role.length, 1, 'inserted parent is reported');
    assert.ok(!r.stdout.includes('09127770001'), 'mobiles are masked');
    const after = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    assert.equal(after, before, 'database file unchanged by the audit');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('bootstrap: the token is refused as a command-line argument and is never echoed', () => {
  const dir = tmpDir();
  try {
    assert.equal(requireDb(dir, 'production').status, 0);
    const issued = cli(dir, ['issue', '--mobile', '09121230009']);
    const token = issued.stdout.split('\n').find((l) => l.length >= 30 && !l.includes(' '));
    const r = cli(dir, ['consume', '--token', token]);
    assert.equal(r.status, 1, 'argv token refused');
    assert.match(r.stderr, /must not be passed as an argument/, 'refused for the argv reason, not for a missing stdin token');
    assert.ok(!(r.stdout + r.stderr).includes(token), 'token not echoed');
    assert.equal(dbAt(dir).prepare("SELECT role FROM users WHERE mobile='09121230009'").get(), undefined, 'refusal creates no admin');
    assert.equal(consumeStdin(dir, token).status, 0, 'the same token still works via stdin');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('bootstrap: concurrent consume attempts with one token - exactly one succeeds', async () => {
  const dir = tmpDir();
  try {
    assert.equal(requireDb(dir, 'production').status, 0);
    const issued = cli(dir, ['issue', '--mobile', '09121230010']);
    const token = issued.stdout.split('\n').find((l) => l.length >= 30 && !l.includes(' '));
    const run = () => new Promise((resolve) => {
      const child = spawn(process.execPath, [path.join(ROOT, 'scripts', 'bootstrap-admin.js'), 'consume', '--token-stdin'],
        { cwd: ROOT, env: { ...process.env, NIMKAT_DATA_DIR: dir, NODE_ENV: 'production' } });
      let err = ''; child.stderr.on('data', (c) => { err += c; });
      child.on('close', (code) => resolve({ code, err }));
      child.stdin.end(`${token}\n`);
    });
    const results = await Promise.all([run(), run(), run(), run()]);
    assert.equal(results.filter((r) => r.code === 0).length, 1, 'exactly one consume succeeds');
    const db = dbAt(dir);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM users WHERE role='admin'").get().n, 1, 'exactly one admin created');
    assert.equal(db.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='admin.bootstrap.completed'").get().n, 1);
    db.close();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('bootstrap: no HTTP route exists for it (operator OS access only)', () => {
  const express = require('express');
  const dir = tmpDir();
  const prev = { dir: process.env.NIMKAT_DATA_DIR, listen: process.env.NIMKAT_AUTO_LISTEN, env: process.env.NODE_ENV };
  try {
    // Stage 6.4: the server requires an explicit NODE_ENV; this in-process test uses the automated-test mode.
    process.env.NIMKAT_DATA_DIR = dir; process.env.NIMKAT_AUTO_LISTEN = 'false'; process.env.NODE_ENV = 'test';
    for (const k of Object.keys(require.cache)) if (k.includes(`${path.sep}src${path.sep}`)) delete require.cache[k];
    const { app } = require('../src/server');
    const paths = [];
    const walk = (stack) => { for (const layer of stack || []) { if (layer.route) paths.push(layer.route.path); else if (layer.handle?.stack) walk(layer.handle.stack); } };
    walk(app.router ? app.router.stack : app._router.stack);
    assert.ok(paths.length > 20, 'route table was read');
    assert.deepEqual(paths.filter((p) => /bootstrap/i.test(String(p))), [], 'no bootstrap route is registered');
    assert.ok(express, 'express loaded');
  } finally {
    if (prev.dir === undefined) delete process.env.NIMKAT_DATA_DIR; else process.env.NIMKAT_DATA_DIR = prev.dir;
    if (prev.listen === undefined) delete process.env.NIMKAT_AUTO_LISTEN; else process.env.NIMKAT_AUTO_LISTEN = prev.listen;
    if (prev.env === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = prev.env;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('bootstrap: tokens are random per issue and a re-issue before completion invalidates the earlier token', () => {
  const dir = tmpDir();
  try {
    assert.equal(requireDb(dir, 'production').status, 0);
    const first = cli(dir, ['issue', '--mobile', '09121230011']).stdout.split('\n').find((l) => l.length >= 30 && !l.includes(' '));
    const second = cli(dir, ['issue', '--mobile', '09121230011']).stdout.split('\n').find((l) => l.length >= 30 && !l.includes(' '));
    assert.ok(first && second && first !== second, 'each issue yields a new random token');
    assert.ok(Buffer.from(second, 'base64url').length >= 24, 'at least 192 bits of entropy');
    assert.equal(consumeStdin(dir, first).status, 1, 'the earlier token is no longer valid');
    assert.equal(consumeStdin(dir, second).status, 0, 'the latest token works');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('bootstrap: enabling SMS before issuance does not block bootstrap (closure is not tied to SMS configuration)', () => {
  const dir = tmpDir();
  try {
    assert.equal(requireDb(dir, 'production').status, 0);
    const db = dbAt(dir);
    db.exec('CREATE TABLE IF NOT EXISTS service_settings (service TEXT PRIMARY KEY, config_json TEXT, secrets_enc TEXT, version INTEGER, updated_at INTEGER)');
    db.prepare("INSERT INTO service_settings (service,config_json,secrets_enc,version,updated_at) VALUES ('sms',?,'',1,?)")
      .run(JSON.stringify({ enabled: true, provider: 'kavenegar', template: 'otp' }), Date.now());
    db.close();
    const issued = cli(dir, ['issue', '--mobile', '09121230012']);
    assert.equal(issued.status, 0, 'issuance is not refused because SMS is configured');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
