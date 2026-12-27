// Stage 6.4: explicit production runtime. Every case boots the REAL server in a separate node process with a
// disposable data directory and throwaway secrets. No production database, credential or real account is used.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Database = require('better-sqlite3');

const ROOT = path.join(__dirname, '..');
const SECRETS = { NIMKAT_SECRET: 'x'.repeat(48), NIMKAT_SETTINGS_KEY: 'ab'.repeat(32), COOKIE_SECURE: 'true' };
const FIXTURE_MOBILES = ['09120000000', '09120000001', '09120000002', '09120000003'];

function run(code, dir, nodeEnv, extra = {}) {
  const env = { ...process.env, ...SECRETS, NIMKAT_DATA_DIR: dir, NIMKAT_AUTO_LISTEN: 'false', ...extra };
  if (nodeEnv === undefined) delete env.NODE_ENV; else env.NODE_ENV = nodeEnv;
  const r = spawnSync(process.execPath, ['-e', code], { cwd: ROOT, env, encoding: 'utf8', timeout: 120000 });
  const line = (r.stdout || '').trim().split('\n').pop() || '';
  let json = null; try { json = JSON.parse(line); } catch {}
  return { status: r.status, stderr: r.stderr, json };
}
const dbCount = (dir, sql, ...args) => {
  const db = new Database(path.join(dir, 'nimkat.db'), { readonly: true });
  try { return db.prepare(sql).get(...args).n; } finally { db.close(); }
};
const tmp = (label) => fs.mkdtempSync(path.join(os.tmpdir(), `nimkat-stage64-${label}-`));

// Loads the real server (all modules), then reports fixture and state facts and exits.
const BOOT_REPORT = `
const {app,db}=require('./src/server');
const q=(s,...a)=>db.prepare(s).get(...a).n;
const out={users:q('SELECT COUNT(*) n FROM users'),teachers:q('SELECT COUNT(*) n FROM teachers'),classes:q('SELECT COUNT(*) n FROM classes'),
 admins:q(\"SELECT COUNT(*) n FROM users WHERE role='admin'\"),coupons:q('SELECT COUNT(*) n FROM coupons'),
 placeholders:q('SELECT COUNT(*) n FROM users WHERE mobile IN (\\'09120000000\\',\\'09120000001\\',\\'09120000002\\',\\'09120000003\\')'),
 migrations:q('SELECT COUNT(*) n FROM data_migrations'),flags:q('SELECT COUNT(*) n FROM record_flags'),controls:q('SELECT COUNT(*) n FROM coupon_controls')};
console.log(JSON.stringify(out));process.exit(0);`;

// Runs against a live listener: OTP request for a placeholder mobile, OTP request for a real-looking mobile,
// and the bootstrap route. Prints only status codes and whether a development OTP code was exposed.
const HTTP_PROBE = `
const {app,db}=require('./src/server');
const s=app.listen(0,'127.0.0.1');
s.once('listening',async()=>{
  const base='http://127.0.0.1:'+s.address().port+'/api';
  const post=async(route,body)=>{const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const t=await r.text();return {status:r.status,text:t};};
  const placeholder=await post('/auth/otp/request',{mobile:'09120000001'});
  const realish=await post('/auth/otp/request',{mobile:'09135550101'});
  const bootstrap=await post('/admin/bootstrap',{token:'x'.repeat(40)});
  console.log(JSON.stringify({placeholderStatus:placeholder.status,placeholderCode:(JSON.parse(placeholder.text).code||null),
    realishStatus:realish.status,realishExposesDevCode:/devCode/.test(realish.text),realishCode:(JSON.parse(realish.text).code||null),
    bootstrapStatus:bootstrap.status}));
  s.close();db.close();process.exit(0);});`;

test('production: the live mode starts without any fixture account, sample teacher, class or demo coupon', () => {
  const dir = tmp('prod-fresh');
  const r = run(BOOT_REPORT, dir, 'production');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.json, { users: 0, teachers: 0, classes: 0, admins: 0, coupons: 0, placeholders: 0, migrations: 1, flags: 0, controls: 1 },
    'fresh production: no sample rows; only the migration bookkeeping and the MEHR05 disable control (both product safety records)');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('fail-safe: a missing NODE_ENV refuses to start, creates no database and activates no fixtures', () => {
  const dir = tmp('unset');
  const r = run(BOOT_REPORT, dir, undefined);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /refusing to start: NODE_ENV is not set/);
  assert.equal(fs.existsSync(path.join(dir, 'nimkat.db')), false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('fail-safe: invalid or ambiguous NODE_ENV values refuse to start (no silent development or test fallback)', () => {
  for (const bad of ['', 'Production', 'PRODUCTION', 'prod', 'staging', 'dev', 'Development', ' production']) {
    const dir = tmp('bad');
    const r = run(BOOT_REPORT, dir, bad);
    assert.notEqual(r.status, 0, `NODE_ENV=${JSON.stringify(bad)} must not start`);
    assert.match(r.stderr, /refusing to start: NODE_ENV (is not set|has an unsupported value)/, `reason for ${JSON.stringify(bad)}`);
    assert.equal(fs.existsSync(path.join(dir, 'nimkat.db')), false, `no database for ${JSON.stringify(bad)}`);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('fixtures exist only in explicitly allowed development and test modes', () => {
  const dev = tmp('dev'); const test_ = tmp('test');
  const d = run(BOOT_REPORT, dev, 'development');
  const t = run(BOOT_REPORT, test_, 'test');
  assert.equal(d.status, 0, d.stderr); assert.equal(t.status, 0, t.stderr);
  for (const [label, r] of [['development', d.json], ['test', t.json]]) {
    assert.ok(r.teachers > 0 && r.classes > 0, `${label}: sample fixtures are available`);
    assert.equal(r.placeholders, 4, `${label}: placeholder fixture identities exist for local work`);
  }
  fs.rmSync(dev, { recursive: true, force: true }); fs.rmSync(test_, { recursive: true, force: true });
});

test('production placeholder identities are blocked at OTP request, and no development OTP code is exposed', () => {
  const dir = tmp('prod-http');
  // Legacy placeholder row, as if an earlier development seed had been migrated into production.
  const boot = run(BOOT_REPORT, dir, 'production');
  assert.equal(boot.status, 0, boot.stderr);
  const db = new Database(path.join(dir, 'nimkat.db'));
  db.prepare("INSERT INTO users (id,mobile,name,role,subtitle,letter) VALUES (1,'09120000001','legacy','student','','ل')").run();
  db.close();
  const r = run(HTTP_PROBE, dir, 'production');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.json.placeholderStatus, 403, 'placeholder mobile is refused');
  assert.equal(r.json.placeholderCode, 'ACCOUNT_BLOCKED');
  assert.equal(r.json.realishExposesDevCode, false, 'production never returns a development OTP code');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('production bootstrap: no HTTP route exists for the administrator bootstrap', () => {
  const dir = tmp('prod-bootstrap');
  const r = run(HTTP_PROBE, dir, 'production');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.json.bootstrapStatus, 404, 'bootstrap is operator-only (CLI), never an HTTP route');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('development contrast: the same probe in development shows the mode difference is explicit, not accidental', () => {
  const dir = tmp('dev-http');
  const r = run(HTTP_PROBE, dir, 'development');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.json.realishExposesDevCode, true, 'development returns the local OTP code (explicit local-only behaviour)');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('repeated production-style boots add no fixtures, no duplicate records and no re-applied migration', () => {
  const dir = tmp('prod-repeat');
  const first = run(BOOT_REPORT, dir, 'production');
  const second = run(BOOT_REPORT, dir, 'production');
  const third = run(BOOT_REPORT, dir, 'production');
  for (const r of [first, second, third]) assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(second.json, first.json, 'second boot changes nothing');
  assert.deepEqual(third.json, first.json, 'third boot changes nothing');
  const applied = () => new Database(path.join(dir, 'nimkat.db'), { readonly: true }).prepare("SELECT applied_at a FROM data_migrations WHERE id='stage6.2-legacy-data-v1'").get().a;
  const a1 = applied();
  run(BOOT_REPORT, dir, 'production');
  assert.equal(applied(), a1, 'migration applied_at is not re-stamped');
  assert.equal(dbCount(dir, 'SELECT COUNT(*) n FROM users'), 0, 'still no users');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('production start requires valid secrets: a short session secret or a malformed settings key refuses to start', () => {
  const dir1 = tmp('prod-secret');
  const short = spawnSync(process.execPath, ['-e', "require('./src/server')"], {
    cwd: ROOT, encoding: 'utf8', timeout: 120000,
    env: { ...process.env, NODE_ENV: 'production', NIMKAT_DATA_DIR: dir1, NIMKAT_AUTO_LISTEN: 'false', NIMKAT_SECRET: 'short', NIMKAT_SETTINGS_KEY: 'ab'.repeat(32), COOKIE_SECURE: 'true' },
  });
  assert.notEqual(short.status, 0, 'short session secret refuses to start');
  const dir2 = tmp('prod-key');
  const badKey = spawnSync(process.execPath, ['-e', "require('./src/server')"], {
    cwd: ROOT, encoding: 'utf8', timeout: 120000,
    env: { ...process.env, NODE_ENV: 'production', NIMKAT_DATA_DIR: dir2, NIMKAT_AUTO_LISTEN: 'false', NIMKAT_SECRET: 'x'.repeat(48), NIMKAT_SETTINGS_KEY: 'not-hex', COOKIE_SECURE: 'true' },
  });
  assert.notEqual(badKey.status, 0, 'malformed settings key refuses to start');
  assert.match(badKey.stderr, /NIMKAT_SETTINGS_KEY must be 64 hex characters/);
  fs.rmSync(dir1, { recursive: true, force: true }); fs.rmSync(dir2, { recursive: true, force: true });
});
