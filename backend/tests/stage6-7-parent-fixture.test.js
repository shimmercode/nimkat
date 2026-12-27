// Stage 6.7 (continuation): test-only parent-role fixture.
// Proves that (1) the fixture refuses every unsafe target, (2) no HTTP route can create or self-grant the parent role,
// (3) the real family invitation scenario works once the disposable fixture exists. Disposable temp DB only.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { assertDisposableTarget, createParentFixture, cleanupParentFixture, parentMobileFor } = require('./support/nondemo-fixture');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage67-parent-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
process.env.NIMKAT_E2E_FIXTURES = '1';
const { app, db } = require('../src/server');

let server; let base;
after(async () => {
  if (server) { server.closeAllConnections(); await new Promise((r) => server.close(r)); }
  try { db.close(); } catch {}
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
});

async function listen() {
  if (server) return;
  server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
}
function session() {
  const jar = {};
  return async function call(method, route, body) {
    const headers = { 'Content-Type': 'application/json' };
    const cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
    if (cookie) headers.Cookie = cookie;
    if (method !== 'GET' && jar.nk_csrf) headers['X-CSRF-Token'] = jar.nk_csrf;
    const r = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const raw of r.headers.getSetCookie()) { const [p] = raw.split(';'); const at = p.indexOf('='); jar[p.slice(0, at)] = decodeURIComponent(p.slice(at + 1)); }
    const text = await r.text(); let data = null; try { data = JSON.parse(text); } catch {}
    return { status: r.status, data, text };
  };
}
async function login(mobile) {
  const c = session();
  const rq = await c('POST', '/auth/otp/request', { mobile });
  const vr = await c('POST', '/auth/otp/verify', { mobile, code: rq.data.devCode });
  assert.equal(vr.status, 200, `login ${mobile}`);
  return c;
}
const env = (over) => ({ ...process.env, ...over });
const CLI = path.join(__dirname, 'support', 'nondemo-fixture-cli.js');
function cli(args, over = {}) {
  try {
    return { code: 0, out: execFileSync(process.execPath, [CLI, ...args], { env: env(over), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) };
  } catch (e) {
    return { code: e.status, err: String(e.stderr || '') };
  }
}

// ---- 1. The guard refuses every unsafe target before any file or row is touched ---------------------------------
test('parent fixture refuses non-test environments, repository data and missing opt-in', () => {
  const real = { NODE_ENV: 'test', NIMKAT_E2E_FIXTURES: '1' };
  assert.throws(() => assertDisposableTarget({ env: { ...real, NODE_ENV: 'production' }, dataDir: DATA_DIR }), /NODE_ENV/);
  assert.throws(() => assertDisposableTarget({ env: { ...real, NIMKAT_E2E_FIXTURES: '0' }, dataDir: DATA_DIR }), /NIMKAT_E2E_FIXTURES/);
  assert.throws(() => assertDisposableTarget({ env: real, dataDir: 'relative/dir' }), /absolute/);
  const repoData = path.resolve(__dirname, '..', 'data');
  assert.throws(() => assertDisposableTarget({ env: real, dataDir: repoData }), /repository data/);
  assert.throws(() => assertDisposableTarget({ env: real, dataDir: path.join(repoData, 'x') }), /repository data/);
});

test('CLI create-parent refuses without the test opt-in and writes nothing', () => {
  const r = cli(['create-parent', 'parent_refused', '1'], { NIMKAT_E2E_FIXTURES: '' , NIMKAT_DATA_DIR: DATA_DIR });
  assert.notEqual(r.code, 0);
  assert.match(r.err, /NIMKAT_E2E_FIXTURES/);
});

test('parent fixture refuses a studentId that is not an existing student', async () => {
  await listen();
  assert.throws(() => createParentFixture(db, { tag: 'parent_bad_1', studentId: 999999 }), /existing student/);
  assert.throws(() => createParentFixture(db, { tag: 'parent_bad_2', studentId: 0 }), /positive integer/);
  assert.throws(() => createParentFixture(db, { tag: 'bad tag!', studentId: 1 }), /tag/);
});

// ---- 2. No HTTP route can create or self-grant the parent role --------------------------------------------------
test('ordinary student cannot self-grant the parent role or call any fixture-like route', async () => {
  await listen();
  const student = await login('09120000201');
  const uid = (await student('GET', '/auth/me')).data.user.id;
  assert.equal(db.prepare('SELECT role FROM users WHERE id=?').get(uid).role, 'student');
  const attempts = [
    ['POST', '/admin/parent-fixtures', { tag: 'x' }],
    ['POST', '/test/parent-fixture', { tag: 'x', studentId: uid }],
    ['POST', '/family/parent-fixture', { tag: 'x', studentId: uid }],
    ['POST', '/auth/role', { role: 'parent' }],
    ['PUT', `/admin/users/${uid}/role`, { role: 'parent' }],
  ];
  for (const [m, route, body] of attempts) {
    const r = await student(m, route, body);
    assert.ok([403, 404, 405].includes(r.status), `${m} ${route} must be refused, got ${r.status}`);
  }
  assert.equal(db.prepare('SELECT role FROM users WHERE id=?').get(uid).role, 'student');
});

test('parent (after fixture) cannot create another parent or change roles', async () => {
  await listen();
  const student = await login('09120000202');
  const sid = (await student('GET', '/auth/me')).data.user.id;
  const fx = createParentFixture(db, { tag: 'parent_sec_01', studentId: sid, now: Date.now });
  const parent = await login(fx.mobile);
  assert.equal((await parent('GET', '/auth/me')).data.user.role, 'parent');
  for (const [m, route, body] of [
    ['POST', '/family/invitations', { scopes: ['schedule'], consent: true }],
    ['PUT', `/admin/users/${sid}/role`, { role: 'admin' }],
    ['POST', '/admin/parent-fixtures', { tag: 'parent_sec_02', studentId: sid }],
  ]) {
    const r = await parent(m, route, body);
    assert.ok([403, 404, 405].includes(r.status), `parent ${m} ${route} must be refused, got ${r.status}`);
  }
  assert.equal(db.prepare('SELECT role FROM users WHERE id=?').get(sid).role, 'student');
  cleanupParentFixture(db, { tag: 'parent_sec_01' });
});

// ---- 3. Real two-account family invitation scenario -------------------------------------------------------------
test('two-account family invitation: student invites, parent accepts through real endpoints, then reads child data', async () => {
  await listen();
  const student = await login('09120000203');
  const sid = (await student('GET', '/auth/me')).data.user.id;
  // Create the parent user WITHOUT a link (the link must come from the real invitation acceptance).
  const fx = createParentFixture(db, { tag: 'parent_fam_01', studentId: sid, now: Date.now, unlinked: true });
  const before = await (await login(fx.mobile))('GET', '/api/parent/students/' + sid);
  // The product answers 404 for an unlinked student so that it does not reveal whether the student exists.
  assert.equal(before.status, 404, 'before acceptance the parent has no child access');
  const inv = await student('POST', '/family/invitations', { scopes: ['schedule'], consent: true });
  assert.equal(inv.status, 201, inv.text.slice(0, 200));
  assert.match(inv.data.token, /^[A-Za-z0-9_-]{32}$/);
  const parent = await login(fx.mobile);
  const accepted = await parent('POST', '/family/accept', { token: inv.data.token });
  assert.equal(accepted.status, 201, accepted.text.slice(0, 200));
  const view = await parent('GET', '/parent/students/' + sid);
  assert.equal(view.status, 200, view.text.slice(0, 200));
  assert.equal(view.data.student.id, sid);
  // The same invitation cannot be reused.
  const reuse = await parent('POST', '/family/accept', { token: inv.data.token });
  assert.equal(reuse.status, 409);
  cleanupParentFixture(db, { tag: 'parent_fam_01' });
});

test('cleanup retains a parent fixture that has dependent records, and removes it once unreferenced', async () => {
  await listen();
  const student = await login('09120000204');
  const sid = (await student('GET', '/auth/me')).data.user.id;
  createParentFixture(db, { tag: 'parent_dep_01', studentId: sid, now: Date.now });
  const parentId = db.prepare('SELECT id FROM users WHERE mobile=?').get(parentMobileFor('parent_dep_01')).id;
  // A real dependent row owned by the parent (a chat reaction), so the parent must not be deleted.
  const room = db.prepare('SELECT id FROM chat_rooms LIMIT 1').get();
  assert.ok(room, 'a chat room exists in the disposable DB');
  const post = db.prepare("INSERT INTO chat_posts(room_id,sender_id,text,client_id,created_at) VALUES(?,?,'x','parent_dep_post',?)").run(room.id, sid, Date.now());
  db.prepare('INSERT INTO chat_reactions(message_id,user_id,created_at) VALUES(?,?,?)').run(Number(post.lastInsertRowid), parentId, Date.now());
  const kept = cleanupParentFixture(db, { tag: 'parent_dep_01' });
  assert.equal(kept.removed, false);
  assert.match(kept.reason, /dependent/);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM users WHERE id=?').get(parentId).c, 1);
  // Remove the dependent row, then cleanup must succeed and the student must remain.
  db.prepare('DELETE FROM chat_reactions WHERE user_id=?').run(parentId);
  const gone = cleanupParentFixture(db, { tag: 'parent_dep_01' });
  assert.equal(gone.removed, true);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM users WHERE id=?').get(parentId).c, 0);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM users WHERE id=?').get(sid).c, 1);
});
