// Stage 6.2 teacher and legacy-account matrix: approved, pending, rejected, and legacy (teacher role, no application).
// Capability checks: onboarding (must stay reachable), payouts and material revocation (approval gates), a
// teacher-only read route, and public listing. Afterwards every account row must still exist with its status
// and role unchanged (no bulk demotion or deletion).
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage62-teacher-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');

let server; let base;
after(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); try { db.close(); } catch {} fs.rmSync(DATA_DIR, { recursive: true, force: true }); });

let seq = 0;
async function teacherAccount(status, teacherId) {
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
  const mobile = `0919${String(7700000 + (++seq)).padStart(7, '0')}`;
  const req = await call('POST', '/auth/otp/request', { mobile });
  const ver = await call('POST', '/auth/otp/verify', { mobile, code: req.data.devCode });
  const id = ver.data.user.id;
  db.prepare("UPDATE users SET role='teacher' WHERE id=?").run(id);
  if (status) {
    // A real (non-demo) teacher profile: demo teacher ids are hidden, so attach to the real teacher 50 inserted below.
    db.prepare('INSERT OR REPLACE INTO teacher_accounts (user_id,teacher_id,status,bio,subject,version,created_at) VALUES (?,?,?,?,?,?,?)')
      .run(id, teacherId, status, 'ب', 'ریاضی', 1, Date.now());
  }
  return { call, id };
}

const CATEGORIES = [
  ['approved', 'approved'],
  ['pending', 'pending'],
  ['rejected', 'rejected'],
  ['legacy-no-application', null],
];
const accounts = {};

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1'); server.once('listening', () => { base = `http://127.0.0.1:${server.address().port}/api`; resolve(); }); });
  // teacher_accounts.teacher_id is UNIQUE, so each approval-bearing account gets its own real profile (50, 51, 52).
  const profile = { approved: 50, pending: 51, rejected: 52 };
  for (const [name, status] of CATEGORIES) {
    if (profile[name]) {
      db.prepare("INSERT INTO teachers (id,name,title,subject,level,rating,reviews_count,classes_held,students,years,price,session_minutes,badges,about,methods,areas,platform,video,credentials,history,subratings,slots,month_badge) SELECT ?,?,title,subject,level,0,0,0,0,years,price,session_minutes,badges,about,methods,areas,platform,video,'[]','[]','[]','[]',0 FROM teachers WHERE id=1").run(profile[name], `مدرس واقعی ${name}`);
    }
    accounts[name] = await teacherAccount(status, profile[name] || null);
  }
});

test('onboarding stays reachable for every teacher category (applicants are not blocked by the approval gate)', async () => {
  for (const [name] of CATEGORIES) {
    const r = await accounts[name].call('GET', '/teacher/onboarding');
    assert.notEqual(r.status, 403, `${name} can open onboarding`);
    assert.notEqual(r.status, 401, `${name} is signed in`);
  }
});

test('capability: a teacher-only read route is open only to approved teachers; others get TEACHER_NOT_APPROVED', async () => {
  for (const [name, status] of CATEGORIES) {
    const r = await accounts[name].call('GET', '/teacher/course-requests');
    if (status === 'approved') assert.equal(r.status, 200, `${name} reaches the capability`);
    else {
      assert.equal(r.status, 403, `${name} is refused`);
      assert.equal(r.data.code, 'TEACHER_NOT_APPROVED', `${name} refused by approval, not by role`);
    }
  }
});

test('earnings: withdrawals from the teacher ledger are gated by approval for every category', async () => {
  for (const [name, status] of CATEGORIES) {
    const r = await accounts[name].call('POST', '/withdrawals', { source: 'teacher', amountToman: 10000, key: `legacy-wd-${name}-000001`, iban: 'IR000000000000000000000000' });
    if (status === 'approved') assert.notEqual(r.data?.code, 'TEACHER_NOT_APPROVED', 'approved teacher passes the gate');
    else {
      assert.equal(r.status, 403);
      assert.equal(r.data.code, 'TEACHER_NOT_APPROVED', `${name} cannot withdraw teacher earnings`);
    }
  }
});

test('materials: revocation is gated by approval for every category (approved owner passes the gate)', async () => {
  for (const [name, status] of CATEGORIES) {
    const r = await accounts[name].call('POST', '/materials/does-not-exist/revoke', {});
    if (status === 'approved') assert.notEqual(r.data?.code, 'TEACHER_NOT_APPROVED');
    else {
      assert.equal(r.status, 403);
      assert.equal(r.data.code, 'TEACHER_NOT_APPROVED', `${name} cannot revoke materials`);
    }
  }
});

test('public listing: no demo teacher is listed for any category; the real teacher is listed', async () => {
  const r = await fetch(`${base}/teachers`);
  const data = await r.json();
  const ids = data.teachers.map((t) => t.id);
  assert.deepEqual(ids, [50], 'only the approved, non-demo teacher is public; pending (51) and rejected (52) profiles are hidden');
  assert.equal(data.teachers[0].rating, 0, 'no fabricated rating on the real teacher');
  assert.equal((await fetch(`${base}/teachers/51`)).status, 404, 'pending teacher profile is not public');
  assert.equal((await fetch(`${base}/teachers/52`)).status, 404, 'rejected teacher profile is not public');
});

test('preservation: every account keeps its row, role and application status (no bulk demotion or deletion)', () => {
  const rows = db.prepare("SELECT u.id,u.role,t.status FROM users u LEFT JOIN teacher_accounts t ON t.user_id=u.id WHERE u.id IN (" + Object.values(accounts).map((a) => a.id).join(',') + ") ORDER BY u.id").all();
  assert.equal(rows.length, CATEGORIES.length, 'every account still exists');
  for (const [name, status] of CATEGORIES) {
    const row = rows.find((r) => r.id === accounts[name].id);
    assert.equal(row.role, 'teacher', `${name} keeps the teacher role (no demotion)`);
    assert.equal(row.status, status, `${name} keeps its application status`);
  }
});
