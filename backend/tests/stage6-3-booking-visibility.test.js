// Stage 6.3: a class of a teacher hidden from the public cannot be quoted or booked by id, even by a logged-in student.
// Covers: demo teacher that still holds an APPROVED account (flagged -> hidden), pending teacher (not approved -> hidden),
// and an approved, visible control teacher (booking path still reachable, proving the refusal is not a blanket failure).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage63-booking-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');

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
  return { status: r.status, data: await r.json().catch(() => null) };
}

const now = Date.now();
const CASES = [
  // [label, classId, teacherId]
  ['demo teacher with approved account', 601, 1],
  ['pending teacher', 602, 61],
  ['approved visible teacher (control)', 603, 62],
];

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1'); server.once('listening', () => { base = `http://127.0.0.1:${server.address().port}/api`; resolve(); }); });
  // Student login through the real OTP flow.
  const mobile = '09127730001';
  const rq = await call('POST', '/auth/otp/request', { mobile });
  await call('POST', '/auth/otp/verify', { mobile, code: rq.data.devCode });
  db.prepare("INSERT INTO teachers (id,name,subject,level,rating,reviews_count,classes_held,students,years,price,session_minutes,badges) VALUES (61,'مدرس در انتظار','ریاضی','متخصص',4.1,1,1,1,1,300000,60,'[]')").run();
  db.prepare("INSERT INTO teachers (id,name,subject,level,rating,reviews_count,classes_held,students,years,price,session_minutes,badges) VALUES (62,'مدرس تأییدشده','ریاضی','متخصص',4.5,3,10,20,5,300000,60,'[]')").run();
  db.prepare("INSERT INTO users (id,mobile,name,role,subtitle,letter) VALUES (961,'09127730002','مدرس در انتظار','teacher','','م'),(962,'09127730003','مدرس تأیید','teacher','','م'),(963,'09127730004','مدرس دمو','teacher','','م')").run();
  const acc = db.prepare('INSERT INTO teacher_accounts (user_id,teacher_id,status,bio,subject,version,created_at) VALUES (?,?,?,?,?,?,?)');
  acc.run(961, 61, 'pending', 'ب', 'ریاضی', 1, now);
  acc.run(962, 62, 'approved', 'ب', 'ریاضی', 1, now);
  acc.run(963, 1, 'approved', 'ب', 'ریاضی', 1, now); // demo teacher 1 (seeded name) with an approved account
  const insClass = db.prepare("INSERT INTO classes (id,title,teacher_id,kind,mode,price,capacity,taken,days,time,sessions,session_minutes,subject,grade,rating,reviews_count) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
  const insOcc = db.prepare("INSERT INTO class_occurrences (id,class_id,teacher_id,starts_at,ends_at,status,created_at) VALUES (?,?,?,?,?,'scheduled',?)");
  for (const [, classId, teacherId] of CASES) {
    insClass.run(classId, `کلاس ${classId}`, teacherId, 'group', 'online', 100000, 10, 0, 'شنبه', '10:00', 4, 60, 'ریاضی', 'دهم', 4, 1);
    insOcc.run(classId * 10, classId, teacherId, now + 86400000, now + 86400000 + 3600000, now);
  }
});

test('hidden teachers: quote and booking by class id are refused (404) and write no booking row', async () => {
  for (const [label, classId] of CASES.slice(0, 2)) {
    const q = await call('POST', '/bookings/quote', { classId, sessions: 1, people: 1 });
    assert.equal(q.status, 404, `quote refused for ${label}`);
    const b = await call('POST', '/bookings', { classId, occurrenceIds: [classId * 10], idempotencyKey: `hidden_booking_${classId}_0001`, method: 'wallet' });
    assert.equal(b.status, 404, `booking refused for ${label} (got ${b.status} ${JSON.stringify(b.data).slice(0, 80)})`);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM bookings WHERE class_id=?').get(classId).n, 0, `no booking row for ${label}`);
  }
});

test('control: an approved, visible teacher is still quotable (the refusal is targeted, not a blanket failure)', async () => {
  const q = await call('POST', '/bookings/quote', { classId: 603, sessions: 1, people: 1 });
  assert.equal(q.status, 200, `control quote (got ${q.status} ${JSON.stringify(q.data).slice(0, 80)})`);
});
