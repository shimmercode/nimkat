// Stage 6.5 regression (owner decision 1, HIDE): the friendly-group route is a second booking entry point.
// A teacher without an approved application must not be able to start a group booking through it, and the
// rejection must write no booking, seat, group, or capacity row. Approved teachers keep working (control).
// Disposable temporary database and throwaway data only.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage65-friendly-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');

let server; let base;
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

const rowCounts = () => ({
  bookings: db.prepare('SELECT COUNT(*) c FROM bookings').get().c,
  seats: db.prepare('SELECT COUNT(*) c FROM booking_seats').get().c,
  groups: db.prepare('SELECT COUNT(*) c FROM friendly_groups').get().c,
  members: db.prepare('SELECT COUNT(*) c FROM friendly_members').get().c,
  taken: db.prepare('SELECT taken FROM classes WHERE id=90').get().taken,
});

let student; let occ; const future = Date.now() + 5 * 86400000;

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1'); server.once('listening', resolve); });
  base = `http://127.0.0.1:${server.address().port}/api`;
  // Enable the friendly policy through the real admin endpoint.
  const admin = await login('09120000000');
  const put = await admin('PUT', '/admin/integrations/friendly', { version: 0, config: { enabled: true } });
  assert.equal(put.status, 200, 'friendly policy enabled for the test');
  // Non-demo, unseeded teacher 90 with one friendly class 90 and one future occurrence.
  const tcols = db.prepare('PRAGMA table_info(teachers)').all().map((c) => c.name);
  const trow = { id: 90, name: 'probe non-demo teacher', subject: 'probe', letter: 'p', color: 'green' };
  const tins = Object.fromEntries(Object.entries(trow).filter(([k]) => tcols.includes(k)));
  db.prepare(`INSERT INTO teachers (${Object.keys(tins).join(',')}) VALUES (${Object.keys(tins).map(() => '?').join(',')})`).run(...Object.values(tins));
  db.prepare("INSERT INTO classes (id,teacher_id,title,kind,capacity,taken,price,subject,grade,mode,days,time,sessions) VALUES (90,90,'probe friendly','friendly',8,0,220000,'probe','probe','online','x','x',1)").run();
  occ = Number(db.prepare("INSERT INTO class_occurrences (class_id,teacher_id,starts_at,ends_at,status,created_at) VALUES (90,90,?,?,'scheduled',?)").run(future, future + 3600000, Date.now()).lastInsertRowid);
  student = await login('09120000001');
});

test('friendly group creation for a teacher with no approved application is rejected and writes no booking, seat, group or capacity row', async () => {
  const before = rowCounts();
  assert.equal(before.bookings, 0, 'precondition: no bookings');
  const r = await student('POST', '/friendly', { classId: 90, size: 2, occurrenceIds: [occ], key: 'stage65_hidden_0001' });
  assert.ok(r.status >= 400 && r.status < 500, `rejected (got ${r.status})`);
  assert.equal(r.data.group, undefined, 'no group returned');
  assert.deepEqual(rowCounts(), before, 'no row written by the rejected request');
});

test('control: the same friendly class works once the teacher has an approved application', async () => {
  db.prepare("INSERT INTO teacher_accounts (user_id,teacher_id,status,created_at,bio,subject) VALUES (2,90,'approved',?,'probe','probe')").run(Date.now());
  const r = await student('POST', '/friendly', { classId: 90, size: 2, occurrenceIds: [occ], key: 'stage65_approved_0001' });
  assert.equal(r.status, 201, r.text.slice(0, 200));
  assert.equal(r.data.group.class_id, 90);
  const after = rowCounts();
  assert.equal(after.groups, 1, 'one group created after approval');
});
