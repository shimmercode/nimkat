// Stage 6.2 NGL authorization matrix. Owner decision: player routes are for authenticated STUDENTS only;
// admin routes are for administrators only. Every one of the registered NGL routes is exercised with every role
// category through real sessions against the real server, and the matrix is checked against the registered routes.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage62-ngl-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');

let server; let base;
after(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); try { db.close(); } catch {} fs.rmSync(DATA_DIR, { recursive: true, force: true }); });

let seq = 0;
// Creates a real session through OTP, then sets the role (and, for teachers, the application status) in the DB.
async function actor(role, status) {
  const jar = {};
  const call = async (method, route, body) => {
    const headers = { 'Content-Type': 'application/json' };
    const cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
    if (cookie) headers.Cookie = cookie;
    if (method !== 'GET' && jar.nk_csrf) headers['X-CSRF-Token'] = jar.nk_csrf;
    const r = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const raw of r.headers.getSetCookie()) { const [p] = raw.split(';'); const at = p.indexOf('='); jar[p.slice(0, at)] = decodeURIComponent(p.slice(at + 1)); }
    return { status: r.status, data: await r.json().catch(() => null) };
  };
  const mobile = `0917${String(7600000 + (++seq)).padStart(7, '0')}`;
  const req = await call('POST', '/auth/otp/request', { mobile });
  const ver = await call('POST', '/auth/otp/verify', { mobile, code: req.data.devCode });
  const id = ver.data.user.id;
  if (role !== 'student') db.prepare('UPDATE users SET role=? WHERE id=?').run(role, id);
  if (role === 'teacher') {
    db.prepare('INSERT OR REPLACE INTO teacher_accounts (user_id,teacher_id,status,bio,subject,version,created_at) VALUES (?,?,?,?,?,?,?)')
      .run(id, 1, status || 'none', 'ب', 'ریاضی', 1, Date.now());
  }
  return { call, id, role };
}

// Role categories. Each is a real authenticated session except 'anonymous'.
const ROLES = ['student', 'parent', 'teacher-approved', 'teacher-pending', 'teacher-legacy', 'unknown-role', 'admin', 'anonymous'];
let actors;
before(async () => {
  server = app.listen(0, '127.0.0.1'); await new Promise((r) => server.once('listening', r)); base = `http://127.0.0.1:${server.address().port}/api`;
  actors = {
    student: await actor('student'),
    parent: await actor('parent'),
    'teacher-approved': await actor('teacher', 'approved'),
    'teacher-pending': await actor('teacher', 'pending'),
    'teacher-legacy': await actor('teacher', 'none'),
    'unknown-role': await actor('unknown-role'),
    admin: await actor('admin'),
    anonymous: { call: async (method, route, body) => {
      const headers = { 'Content-Type': 'application/json' };
      const r = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: r.status, data: await r.json().catch(() => null) };
    } },
  };
});

// The 20 NGL routes. `player` routes must be student-only; `admin` routes must be admin-only.
const ROUTES = [
  ['GET', '/games', 'player'], ['GET', '/games/history', 'player'], ['GET', '/games/season', 'player'],
  ['GET', '/games/challenges', 'player'], ['POST', '/games/challenges/x/claim', 'player'],
  ['POST', '/games/season/reward/claim', 'player'], ['POST', '/games/word/start', 'player'],
  ['GET', '/games/session/nope', 'player'], ['POST', '/games/session/nope/exit', 'player'],
  ['POST', '/games/session/nope/submit', 'player'], ['POST', '/games/session/nope/stage', 'player'],
  ['POST', '/games/session/nope/action', 'player'], ['POST', '/games/duels/queue', 'player'],
  ['GET', '/games/duels/nope', 'player'], ['POST', '/games/duels/nope/answer', 'player'],
  ['GET', '/admin/games', 'admin'], ['PUT', '/admin/games/config', 'admin'],
  ['GET', '/admin/games/suspects', 'admin'], ['GET', '/admin/games/awards', 'admin'], ['GET', '/admin/games/seasons', 'admin'],
];
const BODY = { idempotencyKey: 'authz-key-0000000000001', difficulty: 'easy' };

test('matrix covers exactly the 20 NGL routes that Express registered (no route missing, none extra)', () => {
  const stack = (app.router || app._router).stack;
  const registered = [];
  for (const layer of stack) {
    if (!layer.route) continue;
    for (const m of Object.keys(layer.route.methods)) {
      const p = layer.route.path;
      if (p.startsWith('/api/games') || p.startsWith('/api/admin/games')) registered.push(`${m.toUpperCase()} ${p.replace(/^\/api/, '')}`);
    }
  }
  const expected = ROUTES.map(([m, p]) => `${m} ${p}`);
  const normalise = (p) => p.replace(/:[a-zA-Z]+/g, ':p').replace(/\/(x|nope|word)(?=\/|$)/g, '/:p');
  assert.equal(registered.length, 20, `registered NGL routes: ${registered.length}`);
  assert.deepEqual(registered.map(normalise).sort(), expected.map(normalise).sort());
  assert.equal(ROUTES.filter(([, , k]) => k === 'player').length, 15);
  assert.equal(ROUTES.filter(([, , k]) => k === 'admin').length, 5);
});

for (const [method, route, kind] of ROUTES) {
  test(`NGL ${method} ${route} (${kind}): ${kind === 'player' ? 'only students are allowed' : 'only administrators are allowed'}`, async () => {
    const allowed = kind === 'player' ? 'student' : 'admin';
    for (const role of ROLES) {
      const a = actors[role];
      const body = method === 'GET' ? undefined : BODY;
      const r = await a.call(method, route, body);
      if (role === allowed) {
        assert.notEqual(r.status, 401, `${role} is authenticated`);
        assert.notEqual(r.data?.code, 'FORBIDDEN', `${role} is allowed on ${route}`);
        assert.ok(r.status < 500, `${role} gets a business response, not a server error (${r.status})`);
      } else if (role === 'anonymous') {
        assert.equal(r.status, 401, `anonymous is refused on ${route}`);
      } else {
        assert.equal(r.status, 403, `${role} must be refused on ${route} (got ${r.status})`);
        assert.equal(r.data?.code, 'FORBIDDEN', `${role} refused by the role gate, not by a business rule`);
      }
    }
  });
}

test('policy: an approved teacher, a pending teacher and a legacy teacher can earn nothing from NGL (role gate, not application status)', async () => {
  for (const role of ['teacher-approved', 'teacher-pending', 'teacher-legacy', 'parent', 'unknown-role', 'admin']) {
    const r = await actors[role].call('POST', '/games/word/start', { difficulty: 'easy' });
    assert.equal(r.status, 403, `${role} cannot start a game`);
  }
});
