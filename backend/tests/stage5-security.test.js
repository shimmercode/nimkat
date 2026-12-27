// Stage 5 adversarial role/authorization tests. Real server.js against an isolated temp data dir,
// synthetic users only, no SMS (devCode is returned only outside production), no payment gateway.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage5-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';

const { app, db } = require('../src/server');

let server;
let base;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  try { db.close(); } catch {}
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
});

function client() {
  const jar = {};
  const request = async (method, route, body, extraHeaders = {}) => {
    const headers = { 'Content-Type': 'application/json', ...extraHeaders };
    const cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
    if (cookie) headers.Cookie = cookie;
    if (method !== 'GET' && jar.nk_csrf) headers['X-CSRF-Token'] = jar.nk_csrf;
    const response = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const raw of response.headers.getSetCookie()) {
      const [pair] = raw.split(';');
      const at = pair.indexOf('=');
      jar[pair.slice(0, at)] = decodeURIComponent(pair.slice(at + 1));
    }
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { status: response.status, data };
  };
  return {
    jar,
    get: (route) => request('GET', route),
    post: (route, body) => request('POST', route, body ?? {}),
    put: (route, body) => request('PUT', route, body ?? {}),
    raw: request,
  };
}

let mobileSeq = 0;
const nextMobile = () => `0913${String(7100000 + (++mobileSeq)).padStart(7, '0')}`;

// Real public sign-up: OTP request then verify with an (attacker-controlled) role field.
async function signUp(bodyRole) {
  const c = client();
  const mobile = nextMobile();
  const req = await c.post('/auth/otp/request', { mobile });
  assert.equal(req.status, 200, 'OTP request');
  const body = { mobile, code: req.data.devCode };
  if (bodyRole !== undefined) body.role = bodyRole;
  const ver = await c.post('/auth/otp/verify', body);
  assert.equal(ver.status, 200, 'OTP verify');
  return { client: c, id: ver.data.user.id, mobile, response: ver.data };
}
const roleOf = (id) => db.prepare('SELECT role FROM users WHERE id=?').get(id).role;

test('OTP sign-up ignores any body role; new accounts are always students', async () => {
  for (const forged of ['teacher', 'parent', 'admin']) {
    const s = await signUp(forged);
    assert.equal(s.response.user.role, 'student', `response role for forged ${forged}`);
    assert.equal(roleOf(s.id), 'student', `stored role for forged ${forged}`);
  }
  const plain = await signUp(undefined);
  assert.equal(roleOf(plain.id), 'student');
});

test('profile update cannot write role, teacher or admin fields (forged body)', async () => {
  const s = await signUp();
  const r = await s.client.put('/profile', { name: 'کاربر آزمایشی', role: 'admin', teacher_id: 1, status: 'approved', version: 99 });
  assert.ok([200, 400].includes(r.status), `unexpected status ${r.status}`);
  assert.equal(roleOf(s.id), 'student');
  assert.equal(db.prepare('SELECT COUNT(*) n FROM teacher_accounts WHERE user_id=?').get(s.id).n, 0);
});

test('self-selected student is denied teacher-only and admin routes at the API (not just hidden in UI)', async () => {
  const s = await signUp('teacher');
  const denied = [
    ['GET', '/panel/teacher'],
    ['POST', '/teacher/course-requests', { name: 'x', subject: 'y', sessions: 1 }],
    ['POST', '/teacher/reviews/1/reply', { reply: 'hello' }],
    ['POST', '/club/academic', {}],
    ['POST', '/earnings/terms/accept', { consent: true }],
    ['GET', '/admin/teaching'],
    ['POST', '/admin/teaching/applications/1/review', { status: 'approved', teacherId: 1, version: 0, profileVerified: true }],
  ];
  for (const [method, route, body] of denied) {
    const r = await s.client.raw(method, route, body);
    assert.equal(r.status, 403, `${method} ${route} must be 403 for a student, got ${r.status}`);
  }
  assert.equal(roleOf(s.id), 'student');
});

test('self-selected parent is denied parent-child records; parent-only routes need a DB role', async () => {
  const s = await signUp('parent');
  assert.equal(roleOf(s.id), 'student');
  assert.equal((await s.client.get('/parent/students/1')).status, 403);
  assert.equal((await s.client.get('/parent/students/' + s.id)).status, 403);
});

test('a real parent with no active link gets 404 for any student, never another student record', async () => {
  const parent = await signUp();
  const child = await signUp();
  db.prepare("UPDATE users SET role='parent' WHERE id=?").run(parent.id);
  assert.equal((await parent.client.get('/parent/students/' + child.id)).status, 404);
  // A student cannot read the parent-only record endpoint even for their own id.
  assert.equal((await child.client.get('/parent/students/' + child.id)).status, 403);
});

test('old session follows the database role immediately (promotion and demotion both apply without re-login)', async () => {
  const s = await signUp();
  // Student session: earnings terms acceptance is teacher-only; a student gets 403 before validation.
  assert.equal((await s.client.post('/earnings/terms/accept', { consent: true })).status, 403);
  db.prepare("UPDATE users SET role='teacher' WHERE id=?").run(s.id);
  // Stage 6.2: a teacher role alone is not enough; the approved application is also required.
  const unapproved = await s.client.post('/earnings/terms/accept', { consent: false });
  assert.equal(unapproved.status, 403, 'role without approved application is refused');
  assert.equal(unapproved.data.code, 'TEACHER_NOT_APPROVED');
  db.prepare("INSERT OR REPLACE INTO teacher_accounts (user_id,teacher_id,status,bio,subject,version,created_at) VALUES (?,?,'approved','ب','ریاضی',1,?)").run(s.id, db.prepare('SELECT id FROM teachers ORDER BY id LIMIT 1').get().id, Date.now());
  const promoted = await s.client.post('/earnings/terms/accept', { consent: false });
  assert.equal(promoted.status, 400, 'with approval, the same cookie passes the teacher check (validation error, not 403)');
  db.prepare("UPDATE users SET role='student' WHERE id=?").run(s.id);
  assert.equal((await s.client.post('/earnings/terms/accept', { consent: true })).status, 403, 'demotion revokes teacher access on the next request');
  assert.equal((await s.client.get('/auth/me')).data.user.role, 'student');
});

test('refresh with an old refresh token after role change is rejected and the new session reflects the DB role', async () => {
  const s = await signUp();
  const oldRefresh = s.client.jar.nk_refresh;
  assert.ok(oldRefresh, 'refresh cookie issued');
  db.prepare("UPDATE users SET role='teacher' WHERE id=?").run(s.id);
  const first = await s.client.post('/auth/refresh', {});
  assert.equal(first.status, 200, 'valid refresh rotates the session');
  assert.equal((await s.client.get('/auth/me')).data.user.role, 'teacher', 'rotated session reflects DB role');
  // Replay of the old refresh token must fail (rotation and reuse detection).
  const replay = client();
  replay.jar.nk_refresh = oldRefresh;
  replay.jar.nk_csrf = s.client.jar.nk_csrf;
  const replayed = await replay.post('/auth/refresh', {});
  assert.equal(replayed.status, 401, 'old refresh token must not mint a session');
  // Reuse with the matching CSRF secret revokes the session family (reuse detection): the victim session ends.
  assert.ok(!(await s.client.get('/auth/me')).data?.user, 'session revoked after refresh-token reuse');
  // A fresh login after the role change reflects the database role.
  const again = await signUp();
  assert.equal(roleOf(again.id), 'student');
});

test('realtime SSE: anonymous connections are refused and each user is capped at five open streams', async () => {
  const anon = await fetch(base + '/events');
  assert.equal(anon.status, 401);
  await anon.body?.cancel();

  const s = await signUp();
  const controllers = [];
  try {
    for (let i = 0; i < 5; i++) {
      const ac = new AbortController();
      controllers.push(ac);
      // Hold the stream open: the cap counts live connections.
      const res = await fetch(base + '/events', { headers: { Cookie: Object.entries(s.client.jar).map(([k, v]) => `${k}=${v}`).join('; ') }, signal: ac.signal });
      assert.equal(res.status, 200, `stream ${i + 1} accepted`);
    }
    const sixth = await fetch(base + '/events', { headers: { Cookie: Object.entries(s.client.jar).map(([k, v]) => `${k}=${v}`).join('; ') } });
    assert.equal(sixth.status, 429, 'sixth concurrent stream refused');
    await sixth.body?.cancel();
  } finally {
    controllers.forEach((ac) => ac.abort());
  }
});

test('student earnings view exposes no teacher or affiliate rows belonging to others', async () => {
  const victim = await signUp();
  db.prepare("INSERT INTO session_earnings (booking_id,occurrence_id,teacher_uid,gross_rial,teacher_rial,affiliate_uid,affiliate_rial,created_at) VALUES (?,?,?,?,?,?,?,?)")
    .run(990001, 990001, victim.id, 1000000, 800000, victim.id, 50000, Date.now());
  const attacker = await signUp();
  const r = await attacker.client.get('/earnings');
  assert.equal(r.status, 200);
  const text = JSON.stringify(r.data);
  assert.ok(!text.includes('990001'), 'other user earnings not visible');
  assert.ok(!text.includes('affiliate_uid'));
});
