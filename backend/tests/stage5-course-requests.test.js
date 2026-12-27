// Stage 5 teacher course-request workflow: submit -> admin queue -> inspect -> approve/reject -> teacher sees decision.
// Real server.js, isolated temp data dir, synthetic users only.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage5-cr-'));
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
  const request = async (method, route, body) => {
    const headers = { 'Content-Type': 'application/json' };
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
  return { jar, get: (r) => request('GET', r), post: (r, b) => request('POST', r, b ?? {}) };
}

let seq = 0;
async function signIn(name) {
  const c = client();
  const mobile = `0914${String(7200000 + (++seq)).padStart(7, '0')}`;
  const req = await c.post('/auth/otp/request', { mobile });
  assert.equal(req.status, 200);
  const ver = await c.post('/auth/otp/verify', { mobile, code: req.data.devCode });
  assert.equal(ver.status, 200);
  if (name) db.prepare('UPDATE users SET name=? WHERE id=?').run(name, ver.data.user.id);
  return { client: c, id: ver.data.user.id };
}
// Approved teacher: role plus approved teacher_accounts row linked to a seeded teacher profile.
async function approvedTeacher(name, teacherId) {
  const u = await signIn(name);
  db.prepare("UPDATE users SET role='teacher' WHERE id=?").run(u.id);
  db.prepare(`INSERT OR REPLACE INTO teacher_accounts (user_id,teacher_id,status,bio,subject,version,created_at)
    VALUES (?,?,'approved','بیوگرافی آزمایشی','ریاضی',1,?)`).run(u.id, teacherId, Date.now());
  return u;
}
const profileIds = () => db.prepare('SELECT id FROM teachers ORDER BY id LIMIT 2').all().map((r) => r.id);

test('teacher submit is stored with ownership and timestamp; the teacher sees it as pending', async () => {
  const [tidA] = profileIds();
  const a = await approvedTeacher('مدرس الف', tidA);
  const sub = await a.client.post('/teacher/course-requests', { name: 'دورهٔ جبر', subject: 'ریاضی', sessions: 8, submit: true });
  assert.equal(sub.status, 200);
  assert.equal(sub.data.status, 'pending');
  const row = db.prepare('SELECT * FROM course_requests WHERE name=?').get('دورهٔ جبر');
  assert.equal(row.teacher_id, tidA, 'owned by the submitting teacher profile');
  assert.ok(row.created_at, 'created_at persisted');
  assert.equal(row.reviewed_by, null);
  assert.equal(row.reviewed_at, null);
  const mine = await a.client.get('/teacher/course-requests');
  assert.equal(mine.status, 200);
  const found = mine.data.requests.find((r) => r.name === 'دورهٔ جبر');
  assert.equal(found.status, 'pending');
  assert.equal(found.reviewed_at, null);
});

test('admin queue, inspect and reject: reviewer and time persisted, teacher sees the decision, audit written', async () => {
  const [tidA] = profileIds();
  const a = await approvedTeacher('مدرس ب', tidA);
  const sub = await a.client.post('/teacher/course-requests', { name: 'دورهٔ هندسه', subject: 'ریاضی', sessions: 4, submit: true });
  assert.equal(sub.status, 200);
  const rowId = db.prepare("SELECT id FROM course_requests WHERE name='دورهٔ هندسه'").get().id;

  const admin = await signIn('مدیر آزمایشی');
  db.prepare("UPDATE users SET role='admin' WHERE id=?").run(admin.id);
  const queue = await admin.client.get('/admin/course-requests?status=pending');
  assert.equal(queue.status, 200);
  const item = queue.data.requests.find((r) => r.id === rowId);
  assert.ok(item, 'pending request is in the admin queue');
  assert.equal(item.teacher_name, db.prepare('SELECT name FROM teachers WHERE id=?').get(tidA).name, 'admin sees the linked teacher profile name');
  const inspected = await admin.client.get(`/admin/course-requests/${rowId}`);
  assert.equal(inspected.status, 200);
  assert.equal(inspected.data.request.subject, 'ریاضی');

  assert.equal((await admin.client.get('/admin/course-requests?status=bogus')).status, 400);
  assert.equal((await admin.client.get('/admin/course-requests/999999')).status, 404);

  assert.equal((await admin.client.post(`/admin/course-requests/${rowId}/review`, { status: 'rejected', note: 'کوتاه' })).status, 400, 'rejection needs a reason');
  const rejected = await admin.client.post(`/admin/course-requests/${rowId}/review`, { status: 'rejected', note: 'سرفصل‌ها کامل نیست؛ لطفاً اصلاح کنید.' });
  assert.equal(rejected.status, 200);

  const stored = db.prepare('SELECT status, reviewed_by, reviewed_at, review_note FROM course_requests WHERE id=?').get(rowId);
  assert.equal(stored.status, 'rejected');
  assert.equal(stored.reviewed_by, admin.id, 'reviewer persisted');
  assert.ok(stored.reviewed_at, 'review time persisted');
  assert.match(stored.review_note, /سرفصل/);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='course_request.review' AND subject=?").get(String(rowId)).n, 1);

  const seen = (await a.client.get('/teacher/course-requests')).data.requests.find((r) => r.id === rowId);
  assert.equal(seen.status, 'rejected', 'teacher sees the decision');
  assert.ok(seen.reviewed_at);
  assert.match(seen.review_note, /سرفصل/);

  // A decided request cannot be decided again.
  const again = await admin.client.post(`/admin/course-requests/${rowId}/review`, { status: 'approved' });
  assert.equal(again.status, 409);
  assert.equal(db.prepare('SELECT status FROM course_requests WHERE id=?').get(rowId).status, 'rejected');
});

test('approval path persists the approved status and removes the row from the pending queue', async () => {
  const [, tidB] = profileIds();
  const b = await approvedTeacher('مدرس پ', tidB);
  assert.equal((await b.client.post('/teacher/course-requests', { name: 'دورهٔ فیزیک', subject: 'فیزیک', sessions: 6, submit: true })).status, 200);
  const rowId = db.prepare("SELECT id FROM course_requests WHERE name='دورهٔ فیزیک'").get().id;
  const admin = await signIn('مدیر دوم');
  db.prepare("UPDATE users SET role='admin' WHERE id=?").run(admin.id);
  assert.equal((await admin.client.post(`/admin/course-requests/${rowId}/review`, { status: 'approved' })).status, 200);
  assert.equal(db.prepare('SELECT status FROM course_requests WHERE id=?').get(rowId).status, 'approved');
  const pending = await admin.client.get('/admin/course-requests?status=pending');
  assert.ok(!pending.data.requests.some((r) => r.id === rowId));
  const approved = (await b.client.get('/teacher/course-requests')).data.requests.find((r) => r.id === rowId);
  assert.equal(approved.status, 'approved');
});

test('another teacher cannot see or decide the request; students and teachers cannot use admin routes', async () => {
  const [tidA, tidB] = profileIds();
  const a = await approvedTeacher('مدرس ت', tidA);
  const other = await approvedTeacher('مدرس ث', tidB);
  assert.equal((await a.client.post('/teacher/course-requests', { name: 'دورهٔ شیمی', subject: 'شیمی', sessions: 2, submit: true })).status, 200);
  const rowId = db.prepare("SELECT id FROM course_requests WHERE name='دورهٔ شیمی'").get().id;

  assert.ok(!(await other.client.get('/teacher/course-requests')).data.requests.some((r) => r.id === rowId), 'other teacher list excludes it');
  assert.equal((await other.client.post(`/admin/course-requests/${rowId}/review`, { status: 'approved' })).status, 403);
  assert.equal((await other.client.get(`/admin/course-requests/${rowId}`)).status, 403);
  assert.equal((await a.client.get(`/admin/course-requests/${rowId}`)).status, 403, 'owner teacher cannot inspect via admin route');
  assert.equal((await a.client.post(`/admin/course-requests/${rowId}/review`, { status: 'approved' })).status, 403, 'owner cannot approve own request');

  const student = await signIn('شاگرد');
  assert.equal((await student.client.get('/admin/course-requests')).status, 403);
  assert.equal((await student.client.get('/teacher/course-requests')).status, 403);
  assert.equal(db.prepare('SELECT status FROM course_requests WHERE id=?').get(rowId).status, 'pending', 'no unauthorized change');
});

test('drafts are not in the admin pending queue; migration leaves existing rows and reviewer fields null', async () => {
  const [tidA] = profileIds();
  const a = await approvedTeacher('مدرس ج', tidA);
  assert.equal((await a.client.post('/teacher/course-requests', { name: 'پیش‌نویس تستی', subject: 'ادبیات', sessions: 1, submit: false })).data.status, 'draft');
  const admin = await signIn('مدیر سوم');
  db.prepare("UPDATE users SET role='admin' WHERE id=?").run(admin.id);
  const pending = await admin.client.get('/admin/course-requests?status=pending');
  assert.ok(!pending.data.requests.some((r) => r.name === 'پیش‌نویس تستی'));
  const draftRow = db.prepare("SELECT reviewed_by, reviewed_at, review_note FROM course_requests WHERE name='پیش‌نویس تستی'").get();
  assert.deepEqual(draftRow, { reviewed_by: null, reviewed_at: null, review_note: null });
});
