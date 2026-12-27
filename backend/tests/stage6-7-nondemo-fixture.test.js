// Stage 6.7 (continuation): non-demo fixture safety, isolation, cleanup and the legitimate approval path.
// Disposable temporary database only. Generated IDs only. No HIDE, auth, or runtime code is changed by this file.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { DEMO_IDS, assertDisposableTarget, assertTag, createNonDemoFixture, cleanupNonDemoFixture } = require('./support/nondemo-fixture');
const onboarding = require('./helpers/onboarding');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage67-fixture-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
process.env.NIMKAT_E2E_FIXTURES = '1';
const { app, db } = require('../src/server');

let server; let base; let admin; let student;
after(async () => {
  if (server) { server.closeAllConnections(); await new Promise((r) => server.close(r)); }
  try { db.close(); } catch {}
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
});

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
const counts = () => ({
  users: db.prepare('SELECT COUNT(*) c FROM users').get().c,
  bookings: db.prepare('SELECT COUNT(*) c FROM bookings').get().c,
  ledger: db.prepare('SELECT COUNT(*) c FROM ledger_entries').get().c,
  accounts: db.prepare('SELECT COUNT(*) c FROM teacher_accounts').get().c,
  approved: db.prepare("SELECT COUNT(*) c FROM teacher_accounts WHERE status='approved'").get().c,
  teachers: db.prepare('SELECT COUNT(*) c FROM teachers').get().c,
  classes: db.prepare('SELECT COUNT(*) c FROM classes').get().c,
});
// Real onboarding + real admin review for one fixture teacher profile. Returns the generated profile ID used.
async function approveThroughRealFlow(profileId, mobile) {
  const tc = await login(mobile);
  const uid = (await tc('GET', '/auth/me')).data.user.id;
  let agreement = (await admin('GET', '/admin/teaching')).data.agreement;
  if (!agreement.published) {
    const pub = await admin('PUT', '/admin/teaching/agreement', { version: agreement.version, title: 'توافق‌نامه صرفاً آزمایشی', clauses: onboarding.clauses, published: true });
    assert.equal(pub.status, 200, pub.text.slice(0, 200));
    agreement = pub.data.agreement;
  }
  const d = (await tc('GET', '/teacher/onboarding')).data.draft;
  const saved = await tc('PUT', '/teacher/onboarding', { version: d.version, step: 11, profile: onboarding.profile });
  assert.equal(saved.status, 200, saved.text.slice(0, 200));
  const sent = await tc('POST', '/teacher/onboarding/submit', { version: saved.data.draft.version, agreementVersion: agreement.version, acceptedClauses: [0, 1, 2, 3, 4, 5, 6], attested: true, submissionKey: `stage67_key_${uid}_${Date.now()}` });
  assert.equal(sent.status, 200, sent.text.slice(0, 200));
  const app0 = (await admin('GET', '/admin/teaching')).data.applications.find((a) => a.user_id === uid);
  assert.ok(app0, 'application listed by admin');
  const review = await admin('POST', `/admin/teaching/applications/${uid}/review`, { status: 'approved', teacherId: profileId, version: app0.version, profileVerified: true, note: '' });
  assert.equal(review.status, 200, review.text.slice(0, 200));
  return uid;
}

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1'); server.once('listening', resolve); });
  base = `http://127.0.0.1:${server.address().port}/api`;
  admin = await login('09120000000');
  student = await login('09120000001');
});

test('safety: the fixture refuses every non-disposable target and malformed tag before touching anything', () => {
  const tmp = path.join(os.tmpdir(), 'nimkat-s67-refusal-probe');
  const cases = [
    [{ NODE_ENV: 'production', NIMKAT_E2E_FIXTURES: '1' }, tmp],
    [{ NODE_ENV: 'test' }, tmp],
    [{ NODE_ENV: 'test', NIMKAT_E2E_FIXTURES: '1' }, 'relative/dir'],
    [{ NODE_ENV: 'test', NIMKAT_E2E_FIXTURES: '1' }, path.resolve(__dirname, '..', 'data')],
    [{ NODE_ENV: 'test', NIMKAT_E2E_FIXTURES: '1' }, path.resolve(__dirname, '..', 'data', 'nested')],
    [{ NODE_ENV: 'test', NIMKAT_E2E_FIXTURES: '1' }, '/var/lib/nimkat-not-temporary'],
    [{ NODE_ENV: 'test', NIMKAT_E2E_FIXTURES: '1' }, undefined],
  ];
  for (const [env, dir] of cases) assert.throws(() => assertDisposableTarget({ env, dataDir: dir }), /fixture refused/);
  assert.equal(fs.existsSync(tmp), false, 'refusal created nothing');
  assert.equal(assertDisposableTarget({ env: { NODE_ENV: 'test', NIMKAT_E2E_FIXTURES: '1' }, dataDir: DATA_DIR }), path.resolve(DATA_DIR), 'temporary test directory accepted');
  for (const bad of ['', 'ab', 'has space', 'x'.repeat(41), 'a/b', undefined, 7]) assert.throws(() => assertTag(bad), /fixture refused/);
  assert.equal(assertTag('run_2026-1'), 'run_2026-1');
});

test('generation: IDs are generated, never demo IDs, distinct per call, and repeatable in structure', () => {
  const before = counts();
  const preTeachers = new Set(db.prepare('SELECT id FROM teachers').all().map((r) => r.id));
  const preClasses = new Set(db.prepare('SELECT id FROM classes').all().map((r) => r.id));
  const a = createNonDemoFixture(db, { tag: 'gen0001a' });
  const b = createNonDemoFixture(db, { tag: 'gen0002b' });
  assert.ok(a.teacherId > 7 && b.teacherId > 7, 'generated teacher IDs are not demo teacher IDs');
  assert.ok(!preTeachers.has(a.teacherId) && !preTeachers.has(b.teacherId), 'generated teacher IDs did not exist before');
  assert.ok(!preClasses.has(a.classId) && !preClasses.has(b.classId), 'generated class IDs did not exist before');
  assert.notEqual(a.teacherId, b.teacherId); assert.notEqual(a.classId, b.classId);
  assert.equal(db.prepare('SELECT teacher_id FROM classes WHERE id=?').get(a.classId).teacher_id, a.teacherId, 'class owned by its fixture teacher');
  const after = counts();
  assert.equal(after.teachers, before.teachers + 2); assert.equal(after.classes, before.classes + 2);
  for (const k of ['users', 'bookings', 'ledger', 'accounts', 'approved']) assert.equal(after[k], before[k], `${k} unchanged: no user, booking, ledger, account or approval created`);
  // Demo rows are untouched.
  assert.deepEqual(db.prepare('SELECT id FROM teachers WHERE id BETWEEN 1 AND 7 ORDER BY id').all().map((r) => r.id), [1, 2, 3, 4, 5, 6, 7]);
});

test('cleanup: removes only unreferenced rows of the tag and retains referenced financial/booking records', () => {
  const free = createNonDemoFixture(db, { tag: 'clean001' });
  const busy = createNonDemoFixture(db, { tag: 'clean002' });
  // Simulate a booking referencing the busy class (test-only, in the disposable DB).
  const uid = db.prepare('SELECT id FROM users LIMIT 1').get().id;
  db.prepare('INSERT INTO bookings (user_id,class_id,sessions,people,status) VALUES (?,?,?,?,?)').run(uid, busy.classId, 1, 1, 'confirmed');
  const bookingsBefore = counts().bookings;
  const other = counts();
  const r1 = cleanupNonDemoFixture(db, { tag: 'clean001' });
  assert.equal(r1.removed, true);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM teachers WHERE id=?').get(free.teacherId).c, 0);
  const r2 = cleanupNonDemoFixture(db, { tag: 'clean002' });
  assert.equal(r2.removed, false); assert.match(r2.reason, /retained/);
  assert.ok(r2.refs.some((x) => x.startsWith('bookings.class_id')), 'retention reason names the booking reference');
  assert.equal(db.prepare('SELECT COUNT(*) c FROM classes WHERE id=?').get(busy.classId).c, 1, 'referenced class retained');
  assert.equal(counts().bookings, bookingsBefore, 'booking rows never deleted');
  const after = counts();
  assert.equal(after.users, other.users); assert.equal(after.ledger, other.ledger); assert.equal(after.accounts, other.accounts);
  assert.equal(cleanupNonDemoFixture(db, { tag: 'nothing9' }).removed, false, 'unknown tag is a no-op');
  assert.deepEqual(db.prepare('SELECT id FROM teachers WHERE id BETWEEN 1 AND 7 ORDER BY id').all().map((r) => r.id), [1, 2, 3, 4, 5, 6, 7], 'demo teachers intact after cleanup');
});

test('hidden: before approval the fixture teacher, its class, and demo teachers are not visible', async () => {
  const f = createNonDemoFixture(db, { tag: 'hide0001' });
  assert.equal((await student('GET', `/teachers/${f.teacherId}`)).status, 404, 'fixture teacher hidden before approval');
  const list = await student('GET', '/classes');
  assert.ok(!(list.data.classes || []).some((c) => c.id === f.classId), 'fixture class not listed before approval');
  assert.equal((await student('GET', '/teachers/1')).status, 404, 'demo teacher 1 remains hidden (HIDE)');
  assert.equal((await student('GET', '/teachers/2')).status, 404, 'demo teacher 2 remains hidden (HIDE)');
  assert.equal((await student('POST', '/bookings/quote', { classId: f.classId })).status, 404, 'quote refused for hidden class');
});

test('approval: the fixture teacher becomes visible and quotable only after the real onboarding and admin review', async () => {
  const f = createNonDemoFixture(db, { tag: 'appr0001' });
  assert.equal((await student('GET', `/teachers/${f.teacherId}`)).status, 404, 'hidden before submission');
  const uid = await approveThroughRealFlow(f.teacherId, '09190000201');
  assert.equal(db.prepare('SELECT status FROM teacher_accounts WHERE user_id=?').get(uid).status, 'approved');
  const t = await student('GET', `/teachers/${f.teacherId}`);
  assert.equal(t.status, 200, t.text.slice(0, 200));
  assert.equal(t.data.teacher.name, f.teacherName);
  assert.equal((await student('POST', '/bookings/quote', { classId: f.classId })).status, 200, 'quote after approval');
});

test('bypass: an unapproved non-demo teacher and its class cannot be quoted or booked; no booking row is written', async () => {
  const f = createNonDemoFixture(db, { tag: 'bypa0001' });
  const before = counts();
  const q = await student('POST', '/bookings/quote', { classId: f.classId });
  assert.equal(q.status, 404, 'quote refused for unapproved teacher');
  assert.equal(q.data.error, 'کلاس پیدا نشد.', 'same message as an unknown class');
  const b = await student('POST', '/bookings', { classId: f.classId, idempotencyKey: 'stage67_bypass_0001', method: 'wallet', seats: [], people: 1, sessions: 1, occurrenceIds: [] });
  assert.equal(b.status, 404, `booking refused by the visibility guard: ${b.text.slice(0, 120)}`);
  assert.equal(b.data.error, 'کلاس پیدا نشد.');
  assert.equal(counts().bookings, before.bookings, 'no booking row written');
  assert.equal((await student('GET', `/teachers/${f.teacherId}`)).status, 404, 'unapproved teacher profile hidden');
});
