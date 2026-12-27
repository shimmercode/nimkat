#!/usr/bin/env node
// Stage 6.1: one-time, operator-run creation of the first real administrator.
//
//   node scripts/bootstrap-admin.js issue  --mobile 09XXXXXXXXX        -> prints a one-time token (15 min)
//   node scripts/bootstrap-admin.js consume --token-stdin               -> token read from stdin (pipe)
//   node scripts/bootstrap-admin.js consume                             -> token read from a hidden terminal prompt
//
// The token is NEVER accepted as a command-line argument: argv is visible to other local users (ps) and is
// recorded in shell history. Passing --token is refused.
//
// No HTTP endpoint exists. Access requires OS-level access to the server's data directory (file permissions
// on nimkat.db are the authorization boundary). Bootstrap closes permanently once a real (non-placeholder)
// administrator exists or a bootstrap has been completed. It does NOT depend on SMS configuration.
// The token is stored only as SHA-256, expires after 15 minutes and is single-use. Every check and the claim
// run in one IMMEDIATE transaction, so concurrent consume attempts cannot both succeed.
// The admin still signs in with a real OTP; no password is created. Nothing here sends SMS.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const readline = require('node:readline');
const Database = require('better-sqlite3');
const { isDefaultAccountMobile } = require('../src/modules/auth/default-accounts');

const DATA_DIR = process.env.NIMKAT_DATA_DIR || path.join(__dirname, '..', 'data');
const TOKEN_TTL_MS = 15 * 60 * 1000;

function open() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new Database(path.join(DATA_DIR, 'nimkat.db'));
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, mobile TEXT UNIQUE, name TEXT, role TEXT, subtitle TEXT, letter TEXT);
    CREATE TABLE IF NOT EXISTS admin_bootstrap (
      id TEXT PRIMARY KEY, token_hash TEXT, mobile TEXT, expires_at INTEGER, issued_at INTEGER, completed_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS audit_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, actor_id INTEGER, action TEXT NOT NULL, subject TEXT NOT NULL, metadata TEXT NOT NULL DEFAULT '{}', created_at INTEGER NOT NULL
    );`);
  return db;
}

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const audit = (db, action, subject, metadata = {}) =>
  db.prepare('INSERT INTO audit_events (actor_id,action,subject,metadata,created_at) VALUES (NULL,?,?,?,?)').run(action, subject, JSON.stringify(metadata), Date.now());

// A real admin is any admin whose mobile is not a development placeholder.
function realAdminExists(db) {
  return db.prepare("SELECT mobile FROM users WHERE role='admin'").all().some((u) => !isDefaultAccountMobile(u.mobile));
}

class BootstrapError extends Error {}
const refuse = (message) => { throw new BootstrapError(message); };

// Each operation runs in one IMMEDIATE transaction (write lock taken before the first read).
function issue(db, mobile, now = Date.now()) {
  return db.transaction(() => {
    if (!/^09\d{9}$/.test(String(mobile || ''))) refuse('mobile must be 11 digits starting with 09.');
    if (isDefaultAccountMobile(mobile)) refuse('this number is a development placeholder and cannot be used.');
    const state = db.prepare("SELECT completed_at FROM admin_bootstrap WHERE id='admin'").get();
    if (state?.completed_at) refuse('bootstrap is already completed; it cannot be issued again.');
    if (realAdminExists(db)) refuse('a real administrator already exists; bootstrap is closed.');
    const token = crypto.randomBytes(24).toString('base64url');
    db.prepare(`INSERT INTO admin_bootstrap (id,token_hash,mobile,expires_at,issued_at,completed_at) VALUES ('admin',?,?,?,?,NULL)
      ON CONFLICT(id) DO UPDATE SET token_hash=excluded.token_hash,mobile=excluded.mobile,expires_at=excluded.expires_at,issued_at=excluded.issued_at`)
      .run(sha256(token), mobile, now + TOKEN_TTL_MS, now);
    audit(db, 'admin.bootstrap.issued', 'admin', { expires_in_s: TOKEN_TTL_MS / 1000 });
    return token;
  }).immediate();
}

function consume(db, token, now = Date.now()) {
  const outcome = db.transaction(() => {
    if (!token || token.length < 16) refuse('token is missing or malformed.');
    const row = db.prepare("SELECT * FROM admin_bootstrap WHERE id='admin'").get();
    if (!row || !row.token_hash) refuse('no outstanding bootstrap token.');
    if (row.completed_at) refuse('bootstrap is already completed.');
    if (realAdminExists(db)) refuse('a real administrator already exists; bootstrap is closed.');
    if (now > row.expires_at) refuse('token expired; issue a new one.');
    const given = Buffer.from(sha256(token), 'hex');
    const expected = Buffer.from(row.token_hash, 'hex');
    // Rejections are returned (not thrown) so the audit row survives: a throw would roll the transaction back.
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return { rejected: true };
    // Single-use claim (guarded on the hash; cannot match twice).
    const claimed = db.prepare("UPDATE admin_bootstrap SET token_hash=NULL, completed_at=? WHERE id='admin' AND token_hash=? AND completed_at IS NULL")
      .run(now, row.token_hash);
    if (claimed.changes !== 1) refuse('token was already used.');
    const existing = db.prepare('SELECT id, role FROM users WHERE mobile=?').get(row.mobile);
    let userId;
    if (existing) {
      db.prepare("UPDATE users SET role='admin' WHERE id=?").run(existing.id);
      userId = existing.id;
    } else {
      userId = Number(db.prepare("INSERT INTO users (mobile,name,role,subtitle,letter) VALUES (?,?,?,?,?)")
        .run(row.mobile, 'مدیر نیمکت', 'admin', 'مدیر سیستم', 'م').lastInsertRowid);
    }
    audit(db, 'admin.bootstrap.completed', String(userId), { previous_role: existing ? existing.role : null });
    return { userId };
  }).immediate();
  if (outcome.rejected) {
    audit(db, 'admin.bootstrap.rejected', 'admin', { reason: 'token-mismatch' });
    refuse('token is invalid.');
  }
  return outcome.userId;
}

// Reads the token without echoing it: from stdin when piped, otherwise from a hidden terminal prompt.
function readTokenSecret() {
  if (!process.stdin.isTTY) {
    return new Promise((resolve, reject) => {
      let data = '';
      process.stdin.setEncoding('utf8');
      process.stdin.on('data', (c) => { data += c; });
      process.stdin.on('end', () => resolve(data.split(/\r?\n/)[0].trim()));
      process.stdin.on('error', reject);
    });
  }
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stderr, terminal: true });
    let muted = false;
    rl._writeToOutput = (s) => { if (!muted) process.stderr.write(s); };
    process.stderr.write('bootstrap token (input hidden): ');
    muted = true;
    rl.question('', (answer) => { muted = false; process.stderr.write('\n'); rl.close(); resolve(answer.trim()); });
  });
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const value = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
  return { command, value, rest };
}

async function main(argv) {
  const { command, value } = parseArgs(argv);
  if (argv.some((a) => a === '--token' || a.startsWith('--token='))) {
    console.error('bootstrap-admin: the token must not be passed as an argument. Use: consume --token-stdin, or consume with the hidden prompt.');
    return 1;
  }
  const db = open();
  try {
    if (command === 'issue') {
      const token = issue(db, value('--mobile'));
      console.log(`one-time token (shown once, expires in 15 minutes):\n${token}`);
      return 0;
    }
    if (command === 'consume') {
      const token = await readTokenSecret();
      const userId = consume(db, token);
      console.log(`bootstrap-admin: administrator created (user id ${userId}). Sign in with OTP to the registered mobile.`);
      return 0;
    }
    console.error('bootstrap-admin: usage: issue --mobile <09…> | consume [--token-stdin]');
    return 1;
  } catch (err) {
    if (err instanceof BootstrapError) { console.error(`bootstrap-admin: ${err.message}`); return 1; }
    throw err;
  } finally {
    db.close();
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (err) => {
    console.error('bootstrap-admin: internal error (details withheld).');
    process.exitCode = 1;
  });
}

module.exports = { issue, consume, realAdminExists, sha256, BootstrapError };
