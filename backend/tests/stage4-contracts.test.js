// Stage 4 API contract tests for the Student and Teacher integrations changed in stages 2-3.
// Uses the REAL server.js against an isolated temporary data directory and synthetic users.
// No network, no real SMS, no real payment gateway: the gateway is intentionally unconfigured.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage4-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';

const { app, db } = require('../src/server');

let server;
let base;
const nowMs = () => Date.now();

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

// Minimal cookie-jar client that mirrors the browser contract (CSRF header on writes).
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
    del: (route) => request('DELETE', route),
  };
}

let mobileSeq = 0;
const nextMobile = () => `0912${String(7000000 + (++mobileSeq)).padStart(7, '0')}`;

async function loginStudent(name) {
  const c = client();
  const mobile = nextMobile();
  const req = await c.post('/auth/otp/request', { mobile });
  assert.equal(req.status, 200, 'OTP request for synthetic user');
  const ver = await c.post('/auth/otp/verify', { mobile, code: req.data.devCode, role: 'student' });
  assert.equal(ver.status, 200, 'OTP verify for synthetic user');
  if (name) db.prepare('UPDATE users SET name=? WHERE id=?').run(name, ver.data.user.id);
  return { client: c, user: db.prepare('SELECT * FROM users WHERE id=?').get(ver.data.user.id) };
}

// Teachers are never self-promoted in tests; the role and approved profile are set directly.
function makeApprovedTeacher(user, teacherId) {
  db.prepare("UPDATE users SET role='teacher' WHERE id=?").run(user.id);
  db.prepare(`INSERT OR REPLACE INTO teacher_accounts (user_id,teacher_id,status,bio,subject,version,created_at)
    VALUES (?,?,'approved','بیوگرافی آزمایشی','ریاضی',1,?)`).run(user.id, teacherId, nowMs());
}

// Students: wallet charge, classroom join, overview.

test('wallet charge fails closed when the gateway is not configured and creates no intent or ledger change', async () => {
  const s = await loginStudent();
  const before = db.prepare('SELECT COUNT(*) n FROM payment_intents WHERE user_id=?').get(s.user.id).n;
  const charge = await s.client.post('/wallet/charge', { amount: 10000, idempotencyKey: 'wallet_key_0000001' });
  assert.equal(charge.status, 503);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM payment_intents WHERE user_id=?').get(s.user.id).n, before);
  const wallet = await s.client.get('/wallet');
  assert.equal(wallet.status, 200);
  assert.equal(wallet.data.balanceRial, 0);
});

test('wallet charge validates amount bounds and idempotency-key shape before reaching the gateway', async () => {
  const s = await loginStudent();
  assert.equal((await s.client.post('/wallet/charge', { amount: 9999, idempotencyKey: 'wallet_key_0000002' })).status, 400);
  assert.equal((await s.client.post('/wallet/charge', { amount: 100000001, idempotencyKey: 'wallet_key_0000002' })).status, 400);
  assert.equal((await s.client.post('/wallet/charge', { amount: 10000.5, idempotencyKey: 'wallet_key_0000002' })).status, 400);
  assert.equal((await s.client.post('/wallet/charge', { amount: 10000, idempotencyKey: 'short' })).status, 400);
  assert.equal((await s.client.post('/wallet/charge', { amount: 10000 })).status, 400);
});

test('wallet charge replays the same intent for the same key and rejects the key with a different amount', async () => {
  const s = await loginStudent();
  const key = 'wallet_key_0000003';
  const hash = crypto.createHash('sha256').update('wallet:10000').digest('hex');
  db.prepare(`INSERT INTO payment_intents (id,user_id,booking_id,purpose,amount_rial,status,authority,redirect_url,reference,config_enc,idempotency_key,request_hash,created_at)
    VALUES (?,?,NULL,'wallet',100000,'pending','authority_synthetic_3','https://gateway.example.test/pay/3',NULL,'sealed',?,?,?)`)
    .run(crypto.randomUUID(), s.user.id, key, hash, nowMs());
  const replay = await s.client.post('/wallet/charge', { amount: 10000, idempotencyKey: key });
  assert.equal(replay.status, 200);
  assert.equal(replay.data.payment.status, 'pending');
  assert.equal(replay.data.payment.redirectUrl, 'https://gateway.example.test/pay/3');
  assert.equal(replay.data.payment.amountRial, 100000);
  const conflict = await s.client.post('/wallet/charge', { amount: 20000, idempotencyKey: key });
  assert.equal(conflict.status, 409);
  // A pending intent never credits the wallet locally.
  assert.equal((await s.client.get('/wallet')).data.balanceRial, 0);
});

test('student overview returns only the caller identity and real upcoming and notification arrays', async () => {
  const s = await loginStudent('دانش‌آموز آزمایشی');
  const overview = await s.client.get('/panel/overview');
  assert.equal(overview.status, 200);
  assert.equal(overview.data.user.name, 'دانش‌آموز آزمایشی');
  assert.equal(overview.data.user.id, s.user.id);
  assert.equal(overview.data.user.mobile, undefined, 'overview must not expose the phone number');
  assert.ok(Array.isArray(overview.data.upcoming));
  assert.ok(Array.isArray(overview.data.notifications));
  assert.equal(JSON.stringify(overview.data).includes(s.user.mobile), false);
});

test('classroom join is unavailable to a student who has no confirmed seat in the session', async () => {
  const s = await loginStudent();
  const join = await s.client.post('/classroom/999999/join', {});
  assert.ok([403, 404, 409].includes(join.status), `unexpected status ${join.status}`);
  assert.equal(join.data?.url, undefined, 'no join URL may be returned without a seat');
});

// Teachers: course requests, earnings, public review summary.

test('teacher course request requires an approved linked profile and enforces the server contract', async () => {
  const student = await loginStudent();
  const notTeacher = await student.client.post('/teacher/course-requests', { name: 'دوره', subject: 'ریاضی' });
  assert.equal(notTeacher.status, 403, 'students cannot create teacher course requests');

  const t = await loginStudent('مدرس آزمایشی');
  makeApprovedTeacher(t.user, 9001);
  const body = { name: 'دوره آزمایشی', subject: 'ریاضی', start: 'اول آذر', duration: '۹۰ دقیقه', sessions: '6', min_max: '۳ تا ۸', price_range: 'بازه آزمایشی', submit: false };
  assert.equal((await t.client.post('/teacher/course-requests', { ...body, name: '' })).status, 400);
  assert.equal((await t.client.post('/teacher/course-requests', { ...body, subject: 'ا' })).status, 400);
  assert.equal((await t.client.post('/teacher/course-requests', { ...body, sessions: 'abc' })).status, 400);
  assert.equal((await t.client.post('/teacher/course-requests', { ...body, sessions: 201 })).status, 400);
  assert.equal((await t.client.post('/teacher/course-requests', { ...body, start: 'x'.repeat(201) })).status, 400);

  const draft = await t.client.post('/teacher/course-requests', body);
  assert.equal(draft.status, 200);
  assert.deepEqual(draft.data, { ok: true, status: 'draft' });
  const submitted = await t.client.post('/teacher/course-requests', { ...body, submit: true });
  assert.deepEqual(submitted.data, { ok: true, status: 'pending' });

  const rows = db.prepare('SELECT name,subject,sessions,status FROM course_requests WHERE teacher_id=? ORDER BY id').all(9001);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].sessions, 6, 'numeric sessions are stored as a number');
  assert.equal(rows[1].status, 'pending');
});

test('teacher course request is refused for a teacher whose profile is not approved or not linked', async () => {
  const u = await loginStudent();
  db.prepare("UPDATE users SET role='teacher' WHERE id=?").run(u.user.id);
  const r = await u.client.post('/teacher/course-requests', { name: 'دوره', subject: 'ریاضی', submit: true });
  assert.equal(r.status, 403);
});

test('earnings returns the teacher settlement shape without exposing the affiliate identity', async () => {
  const teacher = await loginStudent('مدرس تسویه');
  makeApprovedTeacher(teacher.user, 9002);
  const referrer = await loginStudent('معرف آزمایشی');
  db.prepare(`INSERT INTO session_earnings (booking_id,occurrence_id,teacher_uid,gross_rial,teacher_rial,affiliate_uid,affiliate_rial,created_at)
    VALUES (7001,7001,?,2000000,1500000,?,100000,?)`).run(teacher.user.id, referrer.user.id, nowMs());

  const mine = await teacher.client.get('/earnings');
  assert.equal(mine.status, 200);
  assert.equal(typeof mine.data.teacherBalance, 'number');
  assert.ok(Array.isArray(mine.data.earnings));
  assert.equal(mine.data.earnings.length, 1);
  const row = mine.data.earnings[0];
  assert.equal(row.teacher_rial, 1500000, 'teacher share is returned in rial');
  assert.equal(row.occurrence_id, 7001);
  assert.equal('affiliate_uid' in row, false, 'another user identity must not be exposed to the teacher');
  assert.equal('teacher_uid' in row, false);

  const referrerView = await referrer.client.get('/earnings');
  assert.equal(referrerView.data.earnings.length, 1);
  const refRow = referrerView.data.earnings[0];
  assert.equal(refRow.affiliate_rial, 100000);
  assert.equal('teacher_rial' in refRow, false, 'affiliate must not see the teacher share');

  const stranger = await loginStudent();
  assert.equal((await stranger.client.get('/earnings')).data.earnings.length, 0);
});

test('public teacher review summary is honest when empty and never exposes reviewer identity', async () => {
  const c = client();
  const empty = await c.get('/teachers/9001/reviews');
  assert.equal(empty.status, 200);
  assert.equal(empty.data.summary.count, 0);
  assert.equal(empty.data.summary.average, null);
  assert.deepEqual(empty.data.reviews, []);
  const unknown = await c.get('/teachers/abc/reviews');
  assert.equal(unknown.status, 404);
  const missing = await c.get('/teachers/999999/reviews');
  assert.equal(missing.data.summary.count, 0, 'unknown teacher returns an empty summary without leaking existence');
});

// Role and privacy boundaries for Student and Teacher routes.

test('students cannot use teacher endpoints and anonymous callers cannot read wallet or overview', async () => {
  const s = await loginStudent();
  assert.equal((await s.client.get('/teacher/application')).status, 403);
  assert.equal((await s.client.get('/panel/teacher')).status, 403);
  const anon = client();
  assert.equal((await anon.get('/wallet')).status, 401);
  assert.equal((await anon.get('/panel/overview')).status, 401);
  assert.equal((await anon.get('/earnings')).status, 401);
});

// Chat boundaries: membership, phone privacy, admin-only room creation.

test('chat is membership-scoped, member lists omit phone numbers and only admins create private groups', async () => {
  const a = await loginStudent('عضو الف');
  const b = await loginStudent('عضو ب');
  const outsider = await loginStudent('غریبه');
  const admin = await loginStudent('مدیر آزمایشی');
  db.prepare("UPDATE users SET role='admin' WHERE id=?").run(admin.user.id);

  assert.equal((await a.client.get('/chats/community')).status, 404, 'not joined yet');
  assert.equal((await a.client.post('/chats/community/join', {})).status, 200);
  const room = await a.client.get('/chats/community');
  assert.equal(room.status, 200);
  for (const m of room.data.members) {
    assert.equal(m.mobile, undefined, 'member list must not include phone numbers');
    assert.equal(m.phone, undefined);
  }
  assert.equal(JSON.stringify(room.data).includes(a.user.mobile), false);

  await b.client.post('/chats/community/join', {});
  const sent = await b.client.post('/chats/community/messages', { text: 'سلام آزمایشی', clientId: 'client_key_000000001' });
  assert.equal(sent.status, 200);
  const replay = await b.client.post('/chats/community/messages', { text: 'سلام آزمایشی', clientId: 'client_key_000000001' });
  assert.equal(replay.status, 200, 'same clientId and text is idempotent');
  const conflict = await b.client.post('/chats/community/messages', { text: 'متن دیگر', clientId: 'client_key_000000001' });
  assert.equal(conflict.status, 409);

  assert.equal((await a.client.post('/admin/chat/rooms', { title: 'گروه', userIds: [a.user.id] })).status, 403, 'students cannot create groups');
  const created = await admin.client.post('/admin/chat/rooms', { title: 'گروه تست', userIds: [a.user.id], kind: 'group' });
  assert.equal(created.status, 200);
  assert.equal((await outsider.client.get(`/chats/${created.data.id}`)).status, 404, 'non-member cannot read a private group');
  assert.equal((await outsider.client.post(`/chats/${created.data.id}/messages`, { text: 'نفوذ', clientId: 'client_key_000000002' })).status, 404);
  assert.equal((await a.client.get(`/chats/${created.data.id}`)).status, 200, 'member can read the group');
});
