// Stage 6.3: one public-visibility rule for every teacher surface, checked directly and through related resources.
// Fixtures: approved real teacher (50), pending (51), rejected (52), unlinked real profile (53, no application),
// and a DEMO teacher (id 1, seeded name) that still holds an APPROVED account. Demo and non-approved teachers
// must be invisible on every route. The unlinked profile is governed by an OWNER DECISION (see
// docs/ui-ux-acceptance/STAGE6.3-LEGACY-TEACHER-VISIBILITY.md); this test asserts only that it is consistent.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage63-visibility-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');

let server; let base;
after(async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); try { db.close(); } catch {} fs.rmSync(DATA_DIR, { recursive: true, force: true }); });

const get = async (route) => {
  const r = await fetch(base + route);
  return { status: r.status, data: await r.json().catch(() => null) };
};

const CLASS = { approved: 500, pending: 501, rejected: 502, unlinked: 503, demoApproved: 504 };
const TEACHER = { approved: 50, pending: 51, rejected: 52, unlinked: 53, demoApproved: 1 };

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1'); server.once('listening', () => { base = `http://127.0.0.1:${server.address().port}/api`; resolve(); }); });
  const now = Date.now();
  const insTeacher = db.prepare("INSERT INTO teachers (id,name,subject,level,rating,reviews_count,classes_held,students,years,price,session_minutes,badges,month_badge) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)");
  insTeacher.run(50, 'مدرس تأییدشده', 'ریاضی', 'متخصص', 4.5, 3, 10, 20, 5, 300000, 60, '[]', 1);
  insTeacher.run(51, 'مدرس در انتظار', 'ریاضی', 'متخصص', 4.1, 1, 1, 1, 1, 300000, 60, '[]', 1);
  insTeacher.run(52, 'مدرس ردشده', 'ریاضی', 'متخصص', 4.2, 1, 1, 1, 1, 300000, 60, '[]', 1);
  insTeacher.run(53, 'مدرس بدون درخواست', 'ریاضی', 'متخصص', 4.3, 1, 1, 1, 1, 300000, 60, '[]', 1);
  db.prepare("INSERT OR IGNORE INTO users (id,mobile,name,role,subtitle,letter) VALUES (?,?,?,?,?,?)")
    .run(950, '09129500001', 'مدرس تایید', 'teacher', '', 'م');
  db.prepare("INSERT OR IGNORE INTO users (id,mobile,name,role,subtitle,letter) VALUES (?,?,?,?,?,?)")
    .run(951, '09129500002', 'مدرس معوق', 'teacher', '', 'م');
  db.prepare("INSERT OR IGNORE INTO users (id,mobile,name,role,subtitle,letter) VALUES (?,?,?,?,?,?)")
    .run(952, '09129500003', 'مدرس رد', 'teacher', '', 'م');
  db.prepare("INSERT OR IGNORE INTO users (id,mobile,name,role,subtitle,letter) VALUES (?,?,?,?,?,?)")
    .run(953, '09129500004', 'مدرس دمو', 'teacher', '', 'م');
  const acc = db.prepare('INSERT INTO teacher_accounts (user_id,teacher_id,status,bio,subject,version,created_at) VALUES (?,?,?,?,?,?,?)');
  acc.run(950, 50, 'approved', 'ب', 'ریاضی', 1, now);
  acc.run(951, 51, 'pending', 'ب', 'ریاضی', 1, now);
  acc.run(952, 52, 'rejected', 'ب', 'ریاضی', 1, now);
  acc.run(953, 1, 'approved', 'ب', 'ریاضی', 1, now);
  const insClass = db.prepare("INSERT INTO classes (id,title,teacher_id,kind,mode,price,capacity,taken,days,time,sessions,session_minutes,subject,grade,rating,reviews_count) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
  const insOcc = db.prepare("INSERT INTO class_occurrences (id,class_id,teacher_id,starts_at,ends_at,status,created_at) VALUES (?,?,?,?,?,'scheduled',?)");
  for (const [k, cid] of Object.entries(CLASS)) {
    insClass.run(cid, `کلاس ${k}`, TEACHER[k], 'group', 'online', 100000, 10, 0, 'شنبه', '10:00', 4, 60, 'ریاضی', 'دهم', 4, 1);
    insOcc.run(cid * 10, cid, TEACHER[k], now + 86400000, now + 86400000 + 3600000, now);
  }
});

const hiddenKeys = ['pending', 'rejected', 'demoApproved'];
const visibleKeys = ['approved'];

test('direct teacher routes: pending, rejected and demo teachers are 404; approved is 200', async () => {
  for (const k of hiddenKeys) assert.equal((await get(`/teachers/${TEACHER[k]}`)).status, 404, `teacher detail ${k}`);
  for (const k of visibleKeys) assert.equal((await get(`/teachers/${TEACHER[k]}`)).status, 200, `teacher detail ${k}`);
});

test('direct teacher listing excludes hidden teachers and includes approved', async () => {
  const ids = (await get('/teachers')).data.teachers.map((t) => t.id);
  assert.ok(ids.includes(50));
  for (const k of hiddenKeys) assert.ok(!ids.includes(TEACHER[k]), `listing must not include ${k}`);
});

test('teacher reviews and availability are 404 for hidden teachers (direct access)', async () => {
  for (const k of hiddenKeys) {
    assert.equal((await get(`/teachers/${TEACHER[k]}/reviews`)).status, 404, `reviews ${k}`);
    assert.equal((await get(`/teachers/${TEACHER[k]}/availability`)).status, 404, `availability ${k}`);
  }
  assert.equal((await get('/teachers/50/availability')).status, 200);
});

test('class detail and class listing hide classes of hidden teachers; teacher cards are never embedded for them', async () => {
  for (const k of hiddenKeys) assert.equal((await get(`/classes/${CLASS[k]}`)).status, 404, `class detail ${k}`);
  assert.equal((await get('/classes/500')).status, 200);
  const body = (await get('/classes')).data;
  const classIds = body.classes.map((c) => c.id);
  for (const k of hiddenKeys) assert.ok(!classIds.includes(CLASS[k]), `class listing must not include ${k}`);
  const embeddedTeacherIds = body.classes.map((c) => c.teacher && c.teacher.id);
  for (const k of hiddenKeys) assert.ok(!embeddedTeacherIds.includes(TEACHER[k]), `no embedded teacher card for ${k}`);
  assert.ok(!body.suggested.some((t) => hiddenKeys.some((k) => TEACHER[k] === t.id)), 'suggested teachers exclude hidden');
});

test('indirect exposure: class schedule (the route that previously leaked) is 404 for hidden teachers', async () => {
  for (const k of hiddenKeys) {
    const r = await get(`/classes/${CLASS[k]}/schedule`);
    assert.equal(r.status, 404, `schedule ${k}`);
    assert.equal(r.data && r.data.occurrences, undefined, `no occurrences leaked for ${k}`);
  }
  const ok = await get('/classes/500/schedule');
  assert.equal(ok.status, 200);
  assert.equal(ok.data.occurrences.length, 1);
});

test('unlinked real profile is treated consistently across surfaces (owner decision pending; no mixed exposure)', async () => {
  const detail = (await get('/teachers/53')).status;
  const inList = (await get('/teachers')).data.teachers.some((t) => t.id === 53);
  const classDetail = (await get('/classes/503')).status;
  const schedule = (await get('/classes/503/schedule')).status;
  const visibleEverywhere = detail === 200 && inList && classDetail === 200 && schedule === 200;
  const hiddenEverywhere = detail === 404 && !inList && classDetail === 404 && schedule === 404;
  assert.ok(visibleEverywhere || hiddenEverywhere, `inconsistent: detail=${detail} list=${inList} class=${classDetail} schedule=${schedule}`);
});
