// Stage 6.1 seed policy: what a FRESH production database contains, and what a MIGRATED database keeps.
// Each database is created by a separate node process that loads the real server (all modules).
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Database = require('better-sqlite3');

const ROOT = path.join(__dirname, '..');
const PROD = { NODE_ENV: 'production', NIMKAT_SECRET: 'p'.repeat(48), COOKIE_SECURE: 'true', NIMKAT_SETTINGS_KEY: 'cd'.repeat(32) };
const SAMPLE_TABLES = ['users', 'teachers', 'classes', 'reviews', 'questions', 'chats', 'messages', 'club_missions', 'club_rewards',
  'club_history', 'wallet_tx', 'notifications', 'upcoming', 'files', 'settlements', 'coupons'];
const PLACEHOLDERS = ['09120000000', '09120000001', '09120000002', '09120000003'];

function loadServer(dir, envOverrides) {
  const env = { ...process.env, NIMKAT_DATA_DIR: dir, NIMKAT_AUTO_LISTEN: 'false', ...envOverrides };
  for (const k of Object.keys(env)) if (env[k] === undefined) delete env[k];
  if (envOverrides.NODE_ENV === undefined) delete env.NODE_ENV;
  const r = spawnSync(process.execPath, ['-e', "require('./src/server'); process.exit(0)"], { cwd: ROOT, env, encoding: 'utf8' });
  return r;
}
const count = (db, t) => db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;

test('fresh production database: no placeholder identities, no sample or demo financial rows; product configuration present', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-seed-prod-'));
  try {
    const r = loadServer(dir, PROD);
    assert.equal(r.status, 0, r.stderr);
    const db = new Database(path.join(dir, 'nimkat.db'), { readonly: true });
    for (const t of SAMPLE_TABLES) assert.equal(count(db, t), 0, `${t} is empty in a fresh production database`);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM users WHERE role=?').get('admin').n, 0, 'no default administrator');
    assert.equal(db.prepare(`SELECT COUNT(*) n FROM users WHERE mobile IN (${PLACEHOLDERS.map(() => '?').join(',')})`).get(...PLACEHOLDERS).n, 0);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM coupons WHERE code='MEHR05'").get().n, 0, 'no demo coupon');
    // Product configuration is still created (not sample data).
    assert.ok(count(db, 'support_articles') > 0, 'support help articles exist');
    assert.equal(db.prepare("SELECT COUNT(*) n FROM chat_rooms WHERE id='community'").get().n, 1, 'public community room exists');
    assert.equal(db.prepare('SELECT COUNT(*) n FROM loyalty_config').get().n, 1, 'loyalty configuration defaults exist');
    db.close();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('unset NODE_ENV: the server refuses to start and creates no database; the data layer alone creates no fixtures', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-seed-unset-'));
  try {
    // Stage 6.4 fail-safe: an unset mode is not silently treated as development or production.
    const r = loadServer(dir, { NODE_ENV: undefined });
    assert.notEqual(r.status, 0, 'server refuses to start without an explicit NODE_ENV');
    assert.match(r.stderr, /refusing to start: NODE_ENV is not set/);
    assert.equal(fs.existsSync(path.join(dir, 'nimkat.db')), false, 'no database file is created by a refused start');
    // The data layer on its own (no server) is also fixture-free when NODE_ENV is unset.
    const env = { ...process.env, NIMKAT_DATA_DIR: dir, NIMKAT_AUTO_LISTEN: 'false' };
    delete env.NODE_ENV;
    const r2 = spawnSync(process.execPath, ['-e', "require('./src/db'); process.exit(0)"], { cwd: ROOT, env, encoding: 'utf8' });
    assert.equal(r2.status, 0, r2.stderr);
    const db = new Database(path.join(dir, 'nimkat.db'), { readonly: true });
    assert.equal(count(db, 'teachers'), 0);
    assert.equal(count(db, 'users'), 0);
    db.close();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('development database still gets the sample fixtures (no regression for local work)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-seed-dev-'));
  try {
    assert.equal(loadServer(dir, { NODE_ENV: 'development' }).status, 0);
    const db = new Database(path.join(dir, 'nimkat.db'), { readonly: true });
    assert.ok(count(db, 'teachers') > 0 && count(db, 'classes') > 0, 'development fixtures present');
    assert.equal(db.prepare("SELECT role FROM users WHERE mobile='09120000000'").get().role, 'admin');
    db.close();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('migration: a legacy database keeps every row when reopened in production and is not re-seeded', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-seed-migrate-'));
  try {
    assert.equal(loadServer(dir, { NODE_ENV: 'development' }).status, 0, 'legacy installation');
    const before = new Database(path.join(dir, 'nimkat.db'), { readonly: true });
    const snapshot = Object.fromEntries(SAMPLE_TABLES.map((t) => [t, count(before, t)]));
    const legacyRows = [...before.prepare('SELECT id,mobile,role FROM users ORDER BY id').all()];
    before.close();
    assert.ok(snapshot.teachers > 0 && snapshot.users > 0, 'legacy rows exist before migration');

    const r = loadServer(dir, PROD);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr + r.stdout, /placeholder account row/, 'startup warns (count only) about legacy placeholder rows');
    const db = new Database(path.join(dir, 'nimkat.db'), { readonly: true });
    for (const t of SAMPLE_TABLES) assert.equal(count(db, t), snapshot[t], `${t} row count unchanged by production startup`);
    assert.deepEqual(db.prepare('SELECT id,mobile,role FROM users ORDER BY id').all(), legacyRows, 'user rows unchanged');
    db.close();
    assert.ok(!(r.stderr + r.stdout).includes('09120000'), 'warning does not print any mobile number');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
