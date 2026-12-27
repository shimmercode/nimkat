// Stage 6.6 F1: POST /api/friendly (and the existing-group accept/pay routes) must answer hidden teachers
// with the same 404 an unknown class gets, and must not reveal approval state. No booking, seat, group,
// capacity, payment, or ledger row may be written for a hidden teacher. Approved teachers still succeed.
// Disposable temporary database and throwaway data only.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage66-friendly-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');

let server; let base; let owner; let member; let occ; let occBad; const future = Date.now() + 5 * 86400000;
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
  ledger: db.prepare('SELECT COUNT(*) c FROM ledger_entries').get().c,
  journals: db.prepare('SELECT COUNT(*) c FROM ledger_journals').get().c,
  taken: db.prepare('SELECT taken FROM classes WHERE id IN (91,92) ORDER BY id').all().map((r) => r.taken).join(','),
});
const setApproval = (status) => db.prepare("UPDATE teacher_accounts SET status=? WHERE teacher_id=91").run(status);

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1'); server.once('listening', resolve); });
  base = `http://127.0.0.1:${server.address().port}/api`;
  const admin = await login('09120000000');
  const put = await admin('PUT', '/admin/integrations/friendly', { version: 0, config: { enabled: true } });
  assert.equal(put.status, 200, 'friendly policy enabled for the test');
  owner = await login('09120000001');
  member = await login('09120000004');
  assert.equal(db.prepare("SELECT role FROM users WHERE mobile='09120000004'").get()?.role, 'student', 'member fixture is a student');
  const tcols = db.prepare('PRAGMA table_info(teachers)').all().map((c) => c.name);
  const ins = (t, row) => { const o = Object.fromEntries(Object.entries(row).filter(([k]) => tcols.includes(k))); db.prepare(`INSERT INTO ${t} (${Object.keys(o).join(',')}) VALUES (${Object.keys(o).map(() => '?').join(',')})`).run(...Object.values(o)); };
  ins('teachers', { id: 91, name: 'probe hidden teacher', subject: 'probe', letter: 'h', color: 'green' });
  ins('teachers', { id: 92, name: 'probe approved teacher', subject: 'probe', letter: 'a', color: 'green' });
  db.prepare("INSERT INTO classes (id,teacher_id,title,kind,capacity,taken,price,subject,grade,mode,days,time,sessions) VALUES (91,91,'hidden friendly','friendly',8,0,220000,'probe','probe','online','x','x',1)").run();
  db.prepare("INSERT INTO classes (id,teacher_id,title,kind,capacity,taken,price,subject,grade,mode,days,time,sessions) VALUES (92,92,'approved friendly','friendly',8,0,220000,'probe','probe','online','x','x',1)").run();
  occ = Number(db.prepare("INSERT INTO class_occurrences (class_id,teacher_id,starts_at,ends_at,status,created_at) VALUES (91,91,?,?,'scheduled',?)").run(future, future + 3600000, Date.now()).lastInsertRowid);
  occBad = Number(db.prepare("INSERT INTO class_occurrences (class_id,teacher_id,starts_at,ends_at,status,created_at) VALUES (92,92,?,?,'scheduled',?)").run(future, future + 3600000, Date.now()).lastInsertRowid);
  db.prepare("INSERT INTO teacher_accounts (user_id,teacher_id,status,created_at,bio,subject) VALUES (2,92,'approved',?,'probe','probe')").run(Date.now());
});

test('create: a hidden teacher gets the same 404 as an unknown class, with no approval detail, and no row is written', async () => {
  const before = rowCounts();
  const hidden = await owner('POST', '/friendly', { classId: 91, size: 2, occurrenceIds: [occ], key: 'stage66_hidden_create' });
  const unknown = await owner('POST', '/friendly', { classId: 999999, size: 2, occurrenceIds: [occ], key: 'stage66_unknown_create' });
  assert.equal(hidden.status, 404, hidden.text.slice(0, 200));
  assert.equal(unknown.status, 404);
  assert.equal(hidden.text, unknown.text, 'hidden and unknown class answers must be byte-identical');
  assert.doesNotMatch(hidden.text, /approv|تایید|تأیید|pending|hidden|مخفی/i, 'no approval state in the body');
  assert.deepEqual(rowCounts(), before, 'no booking, seat, group, member, capacity, journal or ledger row written');
});

test('create: an approved teacher still succeeds (control)', async () => {
  const r = await owner('POST', '/friendly', { classId: 92, size: 2, occurrenceIds: [occBad], key: 'stage66_approved_create' });
  assert.equal(r.status, 201, r.text.slice(0, 200));
  assert.equal(r.data.group.class_id, 92);
});

test('accept and pay: a group whose teacher becomes hidden answers 404 and writes nothing', async () => {
  // Real flow while approved: owner creates a group on approved class 92 and issues an invitation.
  const g = await owner('POST', '/friendly', { classId: 92, size: 2, occurrenceIds: [occBad], key: 'stage66_group_live' });
  assert.equal(g.status, 201, g.text.slice(0, 200));
  const gid = g.data.group.id;
  const invite = await owner('POST', `/friendly/${gid}/invitations`, {});
  assert.equal(invite.status, 201, invite.text.slice(0, 200));
  // Approval is then revoked (revocation only; nothing is fabricated).
  db.prepare("UPDATE teacher_accounts SET status='pending' WHERE teacher_id=92").run();
  const before = rowCounts();
  const acc = await member('POST', '/friendly/invitations/accept', { token: invite.data.token });
  assert.equal(acc.status, 404, acc.text.slice(0, 200));
  assert.doesNotMatch(acc.text, /approv|pending|تایید|تأیید|مخفی/i, 'accept: no approval state in the body');
  assert.deepEqual(rowCounts(), before, 'accept wrote nothing for a hidden teacher');
  // Pay: a joined member on the same (now hidden) group gets 404 before any wallet or ledger work.
  const mid = (db.prepare("SELECT id FROM users WHERE mobile='09120000004'").get()?.id);
  db.prepare("INSERT INTO friendly_members (group_id,user_id,status,joined_at,cycle) VALUES (?,?,'joined',?,1)").run(String(gid), mid, Date.now());
  const beforePay = rowCounts();
  const pay = await member('POST', `/friendly/${gid}/pay`, { key: 'stage66_pay_hidden', expectedShareToman: 220000 });
  assert.equal(pay.status, 404, pay.text.slice(0, 200));
  assert.doesNotMatch(pay.text, /approv|pending|تایید|تأیید|مخفی/i, 'pay: no approval state in the body');
  assert.deepEqual(rowCounts(), beforePay, 'pay wrote no booking, seat, journal, ledger or capacity row');
});
