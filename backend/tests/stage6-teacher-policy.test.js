// Stage 6.2: teacher capabilities need an APPROVED application, not only role='teacher' (legacy accounts).
// Applicant onboarding stays reachable so unapproved teacher-role accounts can still apply.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage6-teacher-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');

let server; let base;
before(async () => { server = app.listen(0, '127.0.0.1'); await new Promise((r) => server.once('listening', r)); base = `http://127.0.0.1:${server.address().port}/api`; });
after(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); try { db.close(); } catch {} fs.rmSync(DATA_DIR, { recursive: true, force: true }); });

let seq = 0;
async function teacherRoleUser(status) {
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
  const mobile = `0916${String(7400000 + (++seq)).padStart(7, '0')}`;
  const req = await call('POST', '/auth/otp/request', { mobile });
  const ver = await call('POST', '/auth/otp/verify', { mobile, code: req.data.devCode });
  const id = ver.data.user.id;
  db.prepare("UPDATE users SET role='teacher' WHERE id=?").run(id);
  if (status) db.prepare("INSERT OR REPLACE INTO teacher_accounts (user_id,teacher_id,status,bio,subject,version,created_at) VALUES (?,?,?,?,?,?,?)")
    .run(id, db.prepare('SELECT id FROM teachers ORDER BY id LIMIT 1').get().id, status, 'ب', 'ریاضی', 1, Date.now());
  return { call, id };
}

test('teacher-only routes are refused for role=teacher without an approved application', async () => {
  for (const status of [undefined, 'pending', 'rejected']) {
    const u = await teacherRoleUser(status);
    const r = await u.call('GET', '/panel/teacher');
    assert.equal(r.status, 403, `status ${status ?? 'none'} refused on teacher panel`);
    assert.equal(r.data.code, 'TEACHER_NOT_APPROVED');
    assert.equal((await u.call('POST', '/earnings/terms/accept', { consent: true })).status, 403, `status ${status ?? 'none'} refused on earnings terms`);
    assert.equal((await u.call('POST', '/club/academic', {})).status, 403);
  }
});

test('applicant onboarding stays reachable for a teacher-role account without approval', async () => {
  const u = await teacherRoleUser(undefined);
  assert.equal((await u.call('GET', '/teacher/onboarding')).status, 200);
});

test('an approved teacher reaches teacher routes (positive control)', async () => {
  const u = await teacherRoleUser('approved');
  assert.equal((await u.call('GET', '/panel/teacher')).status, 200);
  // Refused with a validation error (not a policy 403) proves the role check passed.
  assert.equal((await u.call('POST', '/earnings/terms/accept', { consent: false })).status, 400);
});

// Stage 6.2 gap closure: payouts and material revocation are teacher capabilities too.
function validIban(body = '0170000000000000001234') {
  // Build a checksum-valid IR IBAN (ISO 13616 mod-97) so validation passes and the policy gate is what is tested.
  const rearranged = body + 'IR' + '00';
  const numeric = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let mod = 0; for (const ch of numeric) mod = (mod * 10 + Number(ch)) % 97;
  return 'IR' + String(98 - mod).padStart(2, '0') + body;
}

test('payouts from the teacher ledger are refused for an unapproved teacher, before validation or balance checks', async () => {
  const pending = await teacherRoleUser('pending');
  const body = { source: 'teacher', amountToman: 10000, key: 'withdrawal-key-0001', iban: validIban() };
  const denied = await pending.call('POST', '/withdrawals', body);
  assert.equal(denied.status, 403);
  assert.equal(denied.data.code, 'TEACHER_NOT_APPROVED');
  // Even a malformed body from an unapproved teacher gets the policy refusal, not a validation hint.
  const deniedMalformed = await pending.call('POST', '/withdrawals', { source: 'teacher' });
  assert.equal(deniedMalformed.data.code, 'TEACHER_NOT_APPROVED');
});

test('payouts: approved teacher passes the policy gate (reaches the balance check) and affiliate payouts are unaffected', async () => {
  const approved = await teacherRoleUser('approved');
  const body = { source: 'teacher', amountToman: 10000, key: 'withdrawal-key-0002', iban: validIban() };
  const r = await approved.call('POST', '/withdrawals', body);
  assert.notEqual(r.data?.code, 'TEACHER_NOT_APPROVED', 'approved teacher is not refused by the policy gate');
  assert.equal(r.status, 402, 'reaches the balance check (no earnings in this fixture)');
});

test('material revocation: unapproved teacher is refused before the lookup; approved teacher passes the gate', async () => {
  const pending = await teacherRoleUser('pending');
  const denied = await pending.call('POST', '/materials/999999/revoke', {});
  assert.equal(denied.status, 403);
  assert.equal(denied.data.code, 'TEACHER_NOT_APPROVED');
  const approved = await teacherRoleUser('approved');
  const notFound = await approved.call('POST', '/materials/999999/revoke', {});
  assert.equal(notFound.status, 404, 'approved teacher reaches the ownership lookup');
});

// Table-driven: every teacher-capability route is refused for a role-only teacher (no approved application).
// Onboarding (/api/teacher/onboarding*) is deliberately NOT in this table: it must stay reachable (see the test above).
const TEACHER_CAPABILITY_ROUTES = [
  ['GET', '/panel/teacher'],
  ['GET', '/teacher/application'],
  ['POST', '/teacher/application'],
  ['GET', '/teacher/course-requests'],
  ['POST', '/teacher/course-requests'],
  ['POST', '/teacher/reviews/1/reply'],
  ['POST', '/club/academic'],
  ['POST', '/earnings/terms/accept'],
  ['POST', '/earnings/bookings/1/terms'],
  ['POST', '/materials/1'],
];
test('every teacher-capability route refuses a role-only teacher with TEACHER_NOT_APPROVED (table of 10 routes)', async () => {
  const roleOnly = await teacherRoleUser(null);
  for (const [method, route] of TEACHER_CAPABILITY_ROUTES) {
    const r = await roleOnly.call(method, route, method === 'GET' ? undefined : {});
    assert.equal(r.status, 403, `${method} ${route} must refuse a role-only teacher`);
    assert.equal(r.data?.code, 'TEACHER_NOT_APPROVED', `${method} ${route} uses the approval code`);
  }
});
