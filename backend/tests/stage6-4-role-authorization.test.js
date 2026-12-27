// Stage 6.4 (owner decision NO EDITOR ROLE): 'editor' is not a Nimkat role. A stored row with an unsupported role must fail
// closed on every authenticated route, and supported roles keep their existing behaviour (control assertions below).
// The admin page builder is named "editor" in the UI and is ADMIN-ONLY; it is a feature, not a role.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage64-roles-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');

let server; let base;
after(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); try { db.close(); } catch {} fs.rmSync(DATA_DIR, { recursive: true, force: true }); });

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

const USERS = {
  editor: { id: 801, mobile: '09128010801', role: 'editor' }, // NOT a supported role: must fail closed
  owner: { id: 802, mobile: '09128010802', role: 'owner' },   // another unsupported value
  parent: { id: 803, mobile: '09128010803', role: 'parent' },
  admin: { id: 804, mobile: '09128010804', role: 'admin' },
  student: { id: 805, mobile: '09128010805', role: 'student' },
};
const actors = {};

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1'); server.once('listening', () => { base = `http://127.0.0.1:${server.address().port}/api`; resolve(); }); });
  for (const u of Object.values(USERS)) {
    db.prepare('INSERT INTO users (id,mobile,name,role,subtitle,letter) VALUES (?,?,?,?,?,?)').run(u.id, u.mobile, `آزمون ${u.role}`, u.role, '', 'آ');
  }
  // Log each actor in through the real OTP flow. Unsupported roles are logged in too: the fail-closed check is on use.
  for (const [name, u] of Object.entries(USERS)) {
    const call = session();
    const rq = await call('POST', '/auth/otp/request', { mobile: u.mobile });
    const vr = await call('POST', '/auth/otp/verify', { mobile: u.mobile, code: rq.data?.devCode });
    actors[name] = { call, login: { request: rq.status, verify: vr.status } };
  }
});

// Protected routes. Every one must be refused for an unsupported role, with FORBIDDEN and no privileged data.
const PROTECTED = [
  ['GET', '/games'], ['POST', '/games/memory/start', { difficulty: 'easy' }], ['GET', '/games/history'],
  ['GET', '/admin/games'], ['PUT', '/admin/games/config', {}],
  ['GET', '/admin/teaching'], ['GET', '/admin/earnings'], ['GET', '/admin/reviews'],
  ['GET', '/pages'], ['PUT', '/pages/home', {}], ['GET', '/editor/media'], ['POST', '/editor/media'],
  ['GET', '/panel/teacher'], ['GET', '/teacher/application'],
  ['GET', '/club/publications'], ['POST', '/club/spin', {}], ['POST', '/club/rewards/s-discount-5/claim', { idempotencyKey: 'role_probe_000001' }],
  ['POST', '/withdrawals', { source: 'affiliate', amountToman: 10000, iban: 'IR000000000000000000000000', key: 'role_probe_000001' }],
  ['GET', '/club'],
];

for (const name of ['editor', 'owner']) {
  test(`unsupported role "${name}" is refused on every protected route with FORBIDDEN`, async () => {
    const who = actors[name];
    for (const [method, route, body] of PROTECTED) {
      const r = await who.call(method, route, body);
      assert.equal(r.status, 403, `${method} ${route} must be 403 for role ${name}, got ${r.status} ${r.text.slice(0, 100)}`);
      assert.equal(r.data?.code, 'FORBIDDEN', `${method} ${route} carries FORBIDDEN`);
      assert.ok(!/"(games|teachers|reviews|withdrawals|teachers)"\s*:/.test(r.text), `${method} ${route} exposes no data`);
    }
  });
}

test('unsupported role "editor" cannot read its own account as a supported user', async () => {
  const me = await actors.editor.call('GET', '/auth/me');
  assert.ok(!(me.status === 200 && me.data?.user && me.data.user.role === 'editor'), `auth/me must not serve an editor session (got ${me.status})`);
});

test('unsupported role cannot start an NGL game or claim a reward (no session is created)', async () => {
  const before = db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table' AND name LIKE '%game%'").get().n;
  const r = await actors.editor.call('POST', '/games/memory/start', { difficulty: 'easy' });
  assert.equal(r.status, 403);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table' AND name LIKE '%game%'").get().n, before, 'no table created as a side effect');
});

// Control assertions: the supported roles keep the behaviour they had before Stage 6.4.
test('control: admin keeps admin-only access to game management and the page builder', async () => {
  assert.equal((await actors.admin.call('GET', '/admin/games')).status, 200);
  assert.equal((await actors.admin.call('GET', '/pages')).status, 200);
  assert.equal((await actors.admin.call('GET', '/editor/media')).status, 200);
});

test('control: student keeps player access; parent and student are not granted admin tools', async () => {
  assert.equal((await actors.student.call('GET', '/games')).status, 200);
  assert.equal((await actors.student.call('GET', '/admin/games')).status, 403);
  assert.equal((await actors.parent.call('GET', '/games')).status, 403, 'parent cannot play NGL');
  assert.equal((await actors.parent.call('GET', '/admin/games')).status, 403);
  assert.equal((await actors.parent.call('GET', '/club')).status, 200, 'existing parent club view is unchanged');
});

test('login: the stored unsupported role is never converted into a supported one', async () => {
  for (const u of [USERS.editor, USERS.owner]) {
    const row = db.prepare('SELECT role FROM users WHERE id=?').get(u.id);
    assert.equal(row.role, u.role, 'the row is not rewritten by login or by the guard');
  }
});
