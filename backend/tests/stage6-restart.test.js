// Stage 6.1: FULL-PROCESS restart tests against one persistent data directory that contains legacy rows.
// Each server is a separate `node src/server.js` process (the real entry point). Restarts are real process
// exits followed by new processes. Synthetic numbers only; no SMS is sent (dev OTP returns devCode; production
// refuses placeholders before any SMS).
const os = require('node:os');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Database = require('better-sqlite3');

const ROOT = path.join(__dirname, '..');
const SECRET = 'r'.repeat(48);
const SETTINGS_KEY = 'ab'.repeat(32);
const LEGACY_PLACEHOLDER_ADMIN = '09120000000';
const LEGACY_PLACEHOLDER_STUDENT = '09120000001';
const REAL_STUDENT = '09125550123';
const NEW_ADMIN = '09121230077';

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
  });
}

// Starts the real server process and waits for its listening line.
async function startServer(dir, env, label) {
  const port = await freePort();
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: ROOT,
    env: { ...process.env, NIMKAT_DATA_DIR: dir, PORT: String(port), NIMKAT_AUTO_LISTEN: 'true', ...env },
  });
  let log = '';
  child.stdout.on('data', (c) => { log += c; });
  child.stderr.on('data', (c) => { log += c; });
  const started = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} did not start:\n${log}`)), 60000);
    const poll = setInterval(() => { if (log.includes('listening')) { clearInterval(poll); clearTimeout(timer); resolve(true); } if (child.exitCode !== null) { clearInterval(poll); clearTimeout(timer); reject(new Error(`${label} exited:\n${log}`)); } }, 100);
  });
  assert.ok(started);
  const base = `http://127.0.0.1:${port}`;
  const jarOf = () => ({});
  const request = async (p, { method = 'GET', jar = {}, body } = {}) => {
    const headers = { 'Content-Type': 'application/json' };
    const cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
    if (cookie) headers.Cookie = cookie;
    const r = await fetch(base + '/api' + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const next = { ...jar };
    for (const c of r.headers.getSetCookie()) { const [pair] = c.split(';'); const at = pair.indexOf('='); next[pair.slice(0, at)] = pair.slice(at + 1); }
    let data = null; try { data = await r.json(); } catch { /* non-JSON */ }
    return { status: r.status, data, jar: next };
  };
  const stop = () => new Promise((resolve) => {
    if (child.exitCode !== null) return resolve();
    child.once('exit', () => resolve());
    child.kill('SIGTERM');
  });
  return { request, stop, logs: () => log, pid: child.pid, jarOf };
}

const devEnv = { NODE_ENV: 'development' };
const prodEnv = { NODE_ENV: 'production', NIMKAT_SECRET: SECRET, COOKIE_SECURE: 'true', NIMKAT_SETTINGS_KEY: SETTINGS_KEY };

function cliRun(dir, args, input) {
  return spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'bootstrap-admin.js'), ...args],
    { cwd: ROOT, env: { ...process.env, NIMKAT_DATA_DIR: dir, NODE_ENV: 'production' }, input, encoding: 'utf8' });
}

async function login(server, mobile) {
  const req = await server.request('/auth/otp/request', { method: 'POST', body: { mobile } });
  assert.equal(req.status, 200, `OTP request for ${mobile}: ${JSON.stringify(req.data)}`);
  const ver = await server.request('/auth/otp/verify', { method: 'POST', body: { mobile, code: req.data.devCode } });
  assert.equal(ver.status, 200, `OTP verify for ${mobile}`);
  return ver.jar;
}

test('full-process restart: legacy sessions, placeholder refusal, bootstrap closure across real restarts', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-restart-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const dbFile = path.join(dir, 'nimkat.db');

  // --- Phase A: legacy installation (development seed, placeholder rows and sessions, one real student).
  let server = await startServer(dir, devEnv, 'legacy dev server');
  const legacyAdminJar = await login(server, LEGACY_PLACEHOLDER_ADMIN);
  const legacyPlaceholderStudentJar = await login(server, LEGACY_PLACEHOLDER_STUDENT);
  const realStudentJar = await login(server, REAL_STUDENT);
  assert.equal((await server.request('/auth/me', { jar: legacyAdminJar })).data.user.role, 'admin', 'legacy session valid before the change');
  await server.stop();

  // --- Phase B: restart the SAME data directory as production (legacy rows still present).
  server = await startServer(dir, prodEnv, 'production server (restart 1)');
  const meAdmin = await server.request('/auth/me', { jar: legacyAdminJar });
  assert.equal(meAdmin.data.user, null, 'legacy placeholder admin session is invalid after restart');
  assert.equal((await server.request('/auth/me', { jar: legacyPlaceholderStudentJar })).data.user, null, 'legacy placeholder student session is invalid');
  const realMe = await server.request('/auth/me', { jar: realStudentJar });
  assert.equal(realMe.data.user?.role, 'student', 'positive control: a real legacy session survives the restart');
  assert.equal((await server.request('/auth/otp/request', { method: 'POST', body: { mobile: LEGACY_PLACEHOLDER_ADMIN } })).status, 403, 'placeholder OTP refused in production');
  await server.stop();

  // Legacy rows are retained (no destructive migration).
  let db = new Database(dbFile, { readonly: true });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM users WHERE mobile=?').get(LEGACY_PLACEHOLDER_ADMIN).n, 1, 'placeholder row kept');
  db.close();

  // --- Phase C: bootstrap CLI runs against the live data directory (server stopped here; restart next).
  const issued = cliRun(dir, ['issue', '--mobile', NEW_ADMIN]);
  assert.equal(issued.status, 0, issued.stderr);
  const token = issued.stdout.split('\n').find((l) => l.length >= 30 && !l.includes(' '));
  assert.ok(token);
  const badConsume = cliRun(dir, ['consume', '--token-stdin'], 'not-the-right-token-000\n');
  assert.equal(badConsume.status, 1);
  const consumed = cliRun(dir, ['consume', '--token-stdin'], `${token}\n`);
  assert.equal(consumed.status, 0, consumed.stderr);
  assert.ok(!consumed.stdout.includes(token) && !consumed.stderr.includes(token), 'token not echoed by consume');

  // --- Phase D: restart again with SMS enabled (configuration change must not reopen bootstrap).
  db = new Database(dbFile);
  db.prepare("INSERT INTO service_settings (service,config_json,secrets_enc,version,updated_at) VALUES ('sms',?,?,1,?)")
    .run(JSON.stringify({ enabled: true, provider: 'kavenegar', template: 'otp' }), '', Date.now());
  db.close();
  server = await startServer(dir, prodEnv, 'production server (restart 2)');
  const adminAfterRestart = await server.request('/auth/me', { jar: realStudentJar });
  assert.equal(adminAfterRestart.data.user?.role, 'student', 'real session still valid after restart 2');
  await server.stop();
  const serverLogs = server.logs();

  // Permanent closure: after real restarts and an SMS configuration change, neither reissue nor consume succeeds.
  const reissue = cliRun(dir, ['issue', '--mobile', '09121230078']);
  assert.equal(reissue.status, 1, 'no reissue after completion, restart, or SMS change');
  assert.match(reissue.stderr, /already completed/);
  assert.equal(cliRun(dir, ['consume', '--token-stdin'], `${token}\n`).status, 1, 'used token cannot be replayed after restart');

  // The bootstrap-created administrator persisted; placeholder rows were not deleted.
  db = new Database(dbFile, { readonly: true });
  assert.equal(db.prepare('SELECT role FROM users WHERE mobile=?').get(NEW_ADMIN).role, 'admin');
  // The legacy placeholder admin row (role admin) is retained but blocked; exactly one REAL administrator exists.
  assert.equal(db.prepare("SELECT COUNT(*) n FROM users WHERE role='admin' AND mobile NOT IN ('09120000000','09120000001','09120000002','09120000003')").get().n, 1);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM users WHERE role='admin'").get().n, 2);
  assert.equal(db.prepare("SELECT completed_at IS NOT NULL AS done, token_hash FROM admin_bootstrap WHERE id='admin'").get().done, 1);
  assert.equal(db.prepare("SELECT token_hash FROM admin_bootstrap WHERE id='admin'").get().token_hash, null, 'token hash cleared after use');
  assert.ok(db.prepare('SELECT COUNT(*) n FROM users WHERE mobile=?').get(LEGACY_PLACEHOLDER_ADMIN).n === 1, 'placeholder row retained');
  const dbBytes = fs.readFileSync(dbFile + '-wal', 'utf8').concat(fs.readFileSync(dbFile, 'utf8').toString());
  assert.ok(!dbBytes.includes(token), 'plaintext token never persisted in the database or WAL');
  const auditText = db.prepare('SELECT action, subject, metadata FROM audit_events').all().map((r) => JSON.stringify(r)).join('\n');
  assert.ok(!auditText.includes(token), 'token never appears in audit events');
  assert.ok(!auditText.includes(NEW_ADMIN), 'audit events do not store the administrator mobile');
  assert.ok(!serverLogs.includes(token), 'token never appears in server logs');
  db.close();
});
