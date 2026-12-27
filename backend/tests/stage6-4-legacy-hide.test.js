// Stage 6.4 (owner decision HIDE): a teacher profile without an APPROVED teacher application is hidden from every
// public surface, and nothing is deleted or rewritten. Runs against the real server on a disposable data directory.
// Fixtures:
//   70  approved teacher (user 970), class 700 with one future occurrence  -> must stay public
//   71  legacy profile with NO application (real, non-demo)                -> must be hidden
//   72  pending application (user 972), class 720                          -> must be hidden
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage64-hide-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');
const { applyLegacyDataMigration } = require('../src/legacy-data-migration');

let server; let base;
after(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); try { db.close(); } catch {} fs.rmSync(DATA_DIR, { recursive: true, force: true }); });

const jar = {};
async function call(method, route, body) {
  const headers = { 'Content-Type': 'application/json' };
  const cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
  if (cookie) headers.Cookie = cookie;
  if (method !== 'GET' && jar.nk_csrf) headers['X-CSRF-Token'] = jar.nk_csrf;
  const r = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  for (const raw of r.headers.getSetCookie()) { const [p] = raw.split(';'); const at = p.indexOf('='); jar[p.slice(0, at)] = decodeURIComponent(p.slice(at + 1)); }
  return { status: r.status, text: await r.text() };
}
const get = async (route) => { const r = await call('GET', route); let data = null; try { data = JSON.parse(r.text); } catch {} return { status: r.status, data, text: r.text }; };

// Content hash of the business tables, so "unchanged" is proven by value, not by row count.
const HISTORY_TABLES = ['teachers', 'classes', 'class_occurrences', 'teacher_accounts', 'bookings', 'payment_intents', 'wallet_tx'];
function snapshot() {
  const out = {};
  for (const t of HISTORY_TABLES) {
    const rows = db.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all();
    out[t] = { n: rows.length, sha: crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex') };
  }
  return out;
}

const now = Date.now();
let before0; // snapshot taken right after fixtures are inserted
before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1'); server.once('listening', () => { base = `http://127.0.0.1:${server.address().port}/api`; resolve(); }); });
  const mobile = '09127740001';
  const rq = await call('POST', '/auth/otp/request', { mobile });
  await call('POST', '/auth/otp/verify', { mobile, code: JSON.parse(rq.text).devCode });

  const insTeacher = db.prepare("INSERT INTO teachers (id,name,subject,level,rating,reviews_count,classes_held,students,years,price,session_minutes,badges,month_badge) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)");
  insTeacher.run(70, 'مدرس تأییدشده', 'ریاضی', 'متخصص', 4.5, 3, 10, 20, 5, 300000, 60, '[]', 1);
  insTeacher.run(71, 'مدرس بدون درخواست', 'ریاضی', 'متخصص', 4.4, 2, 4, 6, 2, 300000, 60, '[]', 1);
  insTeacher.run(72, 'مدرس در انتظار', 'ریاضی', 'متخصص', 4.1, 1, 1, 1, 1, 300000, 60, '[]', 1);
  db.prepare("INSERT INTO users (id,mobile,name,role,subtitle,letter) VALUES (970,'09127740970','مدرس تأیید','teacher','','م'),(972,'09127740972','مدرس انتظار','teacher','','م')").run();
  const acc = db.prepare('INSERT INTO teacher_accounts (user_id,teacher_id,status,bio,subject,version,created_at) VALUES (?,?,?,?,?,?,?)');
  acc.run(970, 70, 'approved', 'ب', 'ریاضی', 1, now);
  acc.run(972, 72, 'pending', 'ب', 'ریاضی', 1, now);
  const insClass = db.prepare("INSERT INTO classes (id,title,teacher_id,kind,mode,price,capacity,taken,days,time,sessions,session_minutes,subject,grade,rating,reviews_count) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
  const insOcc = db.prepare("INSERT INTO class_occurrences (id,class_id,teacher_id,starts_at,ends_at,status,created_at) VALUES (?,?,?,?,?,'scheduled',?)");
  for (const [cid, tid] of [[700, 70], [710, 71], [720, 72]]) {
    insClass.run(cid, `کلاس ${cid}`, tid, 'group', 'online', 100000, 10, 0, 'شنبه', '10:00', 4, 60, 'ریاضی', 'دهم', 4, 1);
    insOcc.run(cid * 10, cid, tid, now + 86400000, now + 86400000 + 3600000, now);
  }
  before0 = snapshot();
});

test('HIDE: a legacy profile without an application is hidden from teacher detail, listing, reviews and availability', async () => {
  assert.equal((await get('/teachers/71')).status, 404, 'direct id returns 404');
  assert.equal((await get('/teachers/71/reviews')).status, 404);
  assert.equal((await get('/teachers/71/availability')).status, 404);
  const ids = (await get('/teachers')).data.teachers.map((t) => t.id);
  assert.ok(!ids.includes(71), 'not in public listing');
  assert.ok(ids.includes(70), 'approved teacher is listed');
  assert.equal((await get('/teachers/72')).status, 404, 'pending application is still hidden');
});

test('HIDE: a teacher with a valid approved application remains publicly visible on every teacher and class route', async () => {
  assert.equal((await get('/teachers/70')).status, 200);
  assert.equal((await get('/teachers/70/availability')).status, 200);
  assert.equal((await get('/classes/700')).status, 200);
  const sched = await get('/classes/700/schedule');
  assert.equal(sched.status, 200);
  assert.equal(sched.data.occurrences.length, 1, 'approved class keeps its public schedule');
});

test('HIDE: classes of hidden teachers never appear in listings or detail, and the hidden schedule is indistinguishable from an unknown id', async () => {
  const classIds = (await get('/classes')).data.classes.map((c) => c.id);
  assert.ok(classIds.includes(700));
  assert.ok(!classIds.includes(710) && !classIds.includes(720), 'hidden teachers classes are not listed');
  assert.equal((await get('/classes/710')).status, 404);
  assert.equal((await get('/classes/720')).status, 404);
  const hidden = await get('/classes/710/schedule');
  const unknown = await get('/classes/999999/schedule');
  assert.equal(hidden.status, 404);
  assert.equal(unknown.status, 404);
  assert.equal(hidden.data.error, unknown.data.error, 'same error message as an unknown id');
  assert.deepEqual(Object.keys(hidden.data), Object.keys(unknown.data), 'same response shape: no disclosure of existence');
});

test('HIDE: quote and booking are refused for hidden teachers; no booking, payment or wallet row is written', async () => {
  const before = snapshot();
  for (const classId of [710, 720]) {
    const q = await call('POST', '/bookings/quote', { classId, sessions: 1, people: 1 });
    assert.equal(q.status, 404, `quote refused for class ${classId}`);
    const b = await call('POST', '/bookings', { classId, occurrenceIds: [classId * 10], idempotencyKey: `hide_booking_${classId}_01`, method: 'wallet' });
    assert.equal(b.status, 404, `booking refused for class ${classId}`);
  }
  const after = snapshot();
  for (const t of ['bookings', 'payment_intents', 'wallet_tx']) assert.deepEqual(after[t], before[t], `${t} unchanged after refused requests`);
  // Control: the same flow for an approved teacher is still accepted, so the refusal is targeted.
  assert.equal((await call('POST', '/bookings/quote', { classId: 700, sessions: 1, people: 1 })).status, 200);
});

test('HIDE: database faults are not treated as hidden-profile results (no empty success, no 200)', async () => {
  db.exec('ALTER TABLE teacher_accounts RENAME COLUMN status TO status_fault');
  try {
    const list = await call('GET', '/teachers');
    assert.ok(list.status >= 500, `teacher listing must fail, got ${list.status}`);
    assert.ok(!list.text.includes('"teachers"'), 'no teacher list is returned on a fault');
    const detail = await call('GET', '/teachers/70');
    assert.ok(detail.status >= 500, `teacher detail must fail, got ${detail.status}`);
    const sched = await call('GET', '/classes/700/schedule');
    assert.ok(sched.status >= 500, `schedule must fail, got ${sched.status}`);
  } finally {
    db.exec('ALTER TABLE teacher_accounts RENAME COLUMN status_fault TO status');
  }
  assert.equal((await get('/teachers/70')).status, 200, 'service recovers after the fault is removed');
});

test('HIDE: historical rows are unchanged by requests and by repeated migration runs', async () => {
  const first = applyLegacyDataMigration(db);
  const second = applyLegacyDataMigration(db);
  assert.deepEqual(second.coupons_disabled, [], 'repeat run changes no coupon control');
  assert.deepEqual(second.teachers_hidden, [], 'repeat run changes no demo flag');
  assert.deepEqual(second.users_flagged, [], 'repeat run changes no account flag');
  assert.ok(Array.isArray(first.needs_review));
  const after = snapshot();
  for (const t of HISTORY_TABLES) assert.deepEqual(after[t], before0[t], `${t} identical to the pre-test snapshot`);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM teachers WHERE id=71").get().n, 1, 'hidden profile still exists');
  assert.equal(db.prepare("SELECT COUNT(*) n FROM classes WHERE id IN (710,720)").get().n, 2, 'hidden classes still exist');
});
