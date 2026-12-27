// Stage 6.2: hidden TTY prompt of the admin bootstrap, exercised under a real pseudo-terminal (python3 pty).
// If python3 or a pseudo-terminal is unavailable the tests are SKIPPED and reported as blocked; they are never
// reported as passed. Each test uses a fresh persistent data directory, production mode, throwaway secrets, and
// no real SMS (bootstrap does not send SMS).
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const BACKEND = path.join(__dirname, '..');
const SCRIPT = path.join(BACKEND, 'scripts', 'bootstrap-admin.js');
const DRIVER = path.join(__dirname, 'support', 'tty-consume.py');
const SECRET = crypto.randomBytes(48).toString('hex');
const SETTINGS_KEY = crypto.randomBytes(32).toString('hex');
const MOBILE = '09121234567';

function probePty() {
  const r = spawnSync('python3', ['-c', 'import pty,sys;pty.openpty();sys.stdout.write("ok")'], { encoding: 'utf8' });
  return r.status === 0 && r.stdout === 'ok';
}
const PTY_OK = probePty();
const SKIP = PTY_OK ? false : 'BLOCKED: python3 pseudo-terminal (pty) is not available in this environment';

const env = (dir) => ({ ...process.env, NODE_ENV: 'production', NIMKAT_SECRET: SECRET, NIMKAT_SETTINGS_KEY: SETTINGS_KEY, NIMKAT_DATA_DIR: dir, NIMKAT_AUTO_LISTEN: 'false' });

function issue(dir) {
  const r = spawnSync(process.execPath, [SCRIPT, 'issue', '--mobile', MOBILE], { env: env(dir), encoding: 'utf8' });
  assert.equal(r.status, 0, `issue failed: ${r.stderr}`);
  const lines = r.stdout.trim().split('\n');
  const token = lines[lines.length - 1];
  assert.match(token, /^[A-Za-z0-9_-]{32,}$/, 'issued token has a random, URL-safe form');
  return { token, argvOfIssue: r.stdout };
}

// Runs consume under the pseudo-terminal with the token supplied only through the driver's environment.
function ttyConsume(dir, token) {
  const r = spawnSync('python3', [DRIVER, process.execPath, SCRIPT], {
    encoding: 'utf8', timeout: 90000,
    env: { ...env(dir), BOOTSTRAP_TEST_TOKEN: token },
  });
  assert.equal(r.status, 0, `driver failed: ${r.stderr}`);
  return JSON.parse(r.stdout);
}

function dbDump(dir) {
  // Reads audit rows and bootstrap state from the persistent DB (plain text of every row).
  const r = spawnSync(process.execPath, ['-e', `
    const D=require('better-sqlite3');const d=new D(process.argv[1],{readonly:true});
    const rows={audit:d.prepare('SELECT action,subject,metadata FROM audit_events').all(),boot:d.prepare('SELECT id,mobile,expires_at,completed_at FROM admin_bootstrap').all()};
    console.log(JSON.stringify(rows));`, path.join(dir, 'nimkat.db')], { cwd: BACKEND, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}

function freshDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage62-tty-')); }

test('TTY prompt: secret is absent from argv, process listings, environment and terminal echo; admin is created once', { skip: SKIP }, () => {
  const dir = freshDir();
  try {
    const { token } = issue(dir);
    const r = ttyConsume(dir, token);
    assert.equal(r.prompt_seen, true, 'the hidden prompt appeared');
    assert.equal(r.checks.argv_contains_token, false, 'token not in the argv of the running process');
    assert.equal(r.checks.process_listing_contains_token, false, 'token not in the process listing (ps)');
    assert.equal(r.checks.environ_contains_token, false, 'token not in the process environment');
    assert.equal(r.checks.echo_contains_token, false, 'token not echoed to the terminal');
    assert.equal(r.exit_code, 0, `consume succeeded: ${r.output}`);
    assert.ok(!r.output.includes(token), 'token not in the terminal output');
    const dump = dbDump(dir);
    assert.ok(!dump.includes(token), 'plaintext token not in audit rows or bootstrap state');
    assert.ok(dump.includes('admin.bootstrap.completed'), 'completion is audited');
    const raw = fs.readFileSync(path.join(dir, 'nimkat.db'));
    const wal = fs.existsSync(path.join(dir, 'nimkat.db-wal')) ? fs.readFileSync(path.join(dir, 'nimkat.db-wal')) : Buffer.alloc(0);
    assert.equal(raw.includes(Buffer.from(token)) || wal.includes(Buffer.from(token)), false, 'plaintext token not in the DB file or WAL');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('TTY prompt: single use. A second consume with the same token is refused and no second admin is created', { skip: SKIP }, () => {
  const dir = freshDir();
  try {
    const { token } = issue(dir);
    assert.equal(ttyConsume(dir, token).exit_code, 0);
    const again = ttyConsume(dir, token);
    assert.notEqual(again.exit_code, 0, 'replayed token refused');
    assert.ok(!again.output.includes(token));
    const dump = dbDump(dir);
    assert.ok(!dump.includes(token));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('TTY prompt: expiry. A token past its 15-minute window is refused at the prompt', { skip: SKIP }, () => {
  const dir = freshDir();
  try {
    const { token } = issue(dir);
    // Move the expiry into the past in the persistent DB (the same column the script checks).
    const r = spawnSync(process.execPath, ['-e', `
      const D=require('better-sqlite3');const d=new D(process.argv[1]);
      d.prepare('UPDATE admin_bootstrap SET expires_at=?').run(Date.now()-1000);`, path.join(dir, 'nimkat.db')], { cwd: BACKEND, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const res = ttyConsume(dir, token);
    assert.notEqual(res.exit_code, 0, 'expired token refused');
    assert.match(res.output, /expired/i, 'refusal reports expiry');
    assert.ok(!dbDump(dir).includes('admin.bootstrap.completed'), 'no administrator created from an expired token');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('TTY prompt: a wrong token is refused, the refusal is audited, and the audit never contains the typed value', { skip: SKIP }, () => {
  const dir = freshDir();
  try {
    const { token } = issue(dir);
    const wrong = crypto.randomBytes(24).toString('base64url');
    assert.notEqual(wrong, token);
    const res = ttyConsume(dir, wrong);
    assert.notEqual(res.exit_code, 0, 'wrong token refused');
    assert.ok(!res.output.includes(wrong), 'typed wrong value not echoed');
    const dump = dbDump(dir);
    assert.ok(dump.includes('admin.bootstrap.rejected'), 'rejection audited');
    assert.ok(!dump.includes(wrong), 'typed value not in audit');
    assert.ok(!dump.includes(token), 'real token not in audit');
    // The real token still works afterwards (a failed attempt does not burn it).
    assert.equal(ttyConsume(dir, token).exit_code, 0, 'the correct token still works after a rejected attempt');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
