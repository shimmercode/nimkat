// Stage 6.6 follow-up: Friendly Pay for a hidden teacher must answer 404 (unknown-class message) even when the
// student's wallet is funded, so no approval state or wallet state is disclosed, and no ledger, booking, seat,
// group, or capacity row is written. Disposable temporary database and throwaway fixtures only.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage66f-pay-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');

let server; let base; let owner; let member; let gid; let shareToman; const future = Date.now() + 5 * 86400000;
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
  bookings: db.prepare('SELECT COUNT(*) c FROM bookings').get().c,
  seats: db.prepare('SELECT COUNT(*) c FROM booking_seats').get().c,
  groups: db.prepare('SELECT COUNT(*) c FROM friendly_groups').get().c,
  members: db.prepare("SELECT COUNT(*) c FROM friendly_members WHERE status IN ('joined','paid','confirmed')").get().c,
  journals: db.prepare('SELECT COUNT(*) c FROM ledger_journals').get().c,
  entries: db.prepare('SELECT COUNT(*) c FROM ledger_entries').get().c,
  taken: db.prepare('SELECT taken FROM classes WHERE id=93').get().taken,
});

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1'); server.once('listening', resolve); });
  base = `http://127.0.0.1:${server.address().port}/api`;
  const admin = await login('09120000000');
  assert.equal((await admin('PUT', '/admin/integrations/friendly', { version: 0, config: { enabled: true } })).status, 200);
  owner = await login('09120000001');
  member = await login('09120000005');
  assert.equal(db.prepare("SELECT role FROM users WHERE mobile='09120000005'").get()?.role, 'student', 'member fixture is a student');
  const tcols = db.prepare('PRAGMA table_info(teachers)').all().map((c) => c.name);
  const row = { id: 93, name: 'probe hidden pay teacher', subject: 'probe', letter: 'h', color: 'green' };
  const o = Object.fromEntries(Object.entries(row).filter(([k]) => tcols.includes(k)));
  db.prepare(`INSERT INTO teachers (${Object.keys(o).join(',')}) VALUES (${Object.keys(o).map(() => '?').join(',')})`).run(...Object.values(o));
  db.prepare("INSERT INTO classes (id,teacher_id,title,kind,capacity,taken,price,subject,grade,mode,days,time,sessions) VALUES (93,93,'hidden pay friendly','friendly',8,0,220000,'probe','probe','online','x','x',1)").run();
  const occ = Number(db.prepare("INSERT INTO class_occurrences (class_id,teacher_id,starts_at,ends_at,status,created_at) VALUES (93,93,?,?,'scheduled',?)").run(future, future + 3600000, Date.now()).lastInsertRowid);
  db.prepare("INSERT INTO teacher_accounts (user_id,teacher_id,status,created_at,bio,subject) VALUES (2,93,'approved',?,'probe','probe')").run(Date.now());
  // Group and joined member created while approved (same starting state for the pay check).
  const g = await owner('POST', '/friendly', { classId: 93, size: 2, occurrenceIds: [occ], key: 'stage66f_group_0001' });
  assert.equal(g.status, 201, g.text.slice(0, 200));
  gid = g.data.group.id;
  const inv = await owner('POST', `/friendly/${gid}/invitations`, {});
  assert.equal(inv.status, 201, inv.text.slice(0, 200));
  assert.equal((await member('POST', '/friendly/invitations/accept', { token: inv.data.token })).status, 200);
  shareToman = db.prepare('SELECT share_toman s FROM friendly_groups WHERE id=?').get(gid).s;
  // Approval revoked (revocation only). The student's wallet is then funded (fixture ledger row, disposable DB).
  db.prepare("UPDATE teacher_accounts SET status='pending' WHERE teacher_id=93").run();
  db.prepare("INSERT INTO ledger_journals (id,reference,kind,created_at) VALUES ('fund-stage66f','fund:stage66f','probe_fund',?)").run(Date.now());
  db.prepare("INSERT INTO ledger_entries (journal_id,account,amount_rial) VALUES ('fund-stage66f',?,500000000)").run(`user:${db.prepare("SELECT id FROM users WHERE mobile='09120000005'").get().id}`);
});

test('pay with a funded wallet for a hidden teacher: 404 with the unknown-class message, no approval or wallet disclosure, no write', async () => {
  const before = counts();
  const r = await member('POST', `/friendly/${gid}/pay`, { key: 'stage66f_pay_funded_0001', expectedShareToman: shareToman });
  assert.equal(r.status, 404, r.text.slice(0, 200));
  assert.equal(r.data.error, 'کلاس دوستانه پیدا نشد.', 'same message as an unknown class');
  assert.doesNotMatch(r.text, /تأیید|تایید|approv|pending|کیف پول|wallet|موجودی|balance/i, 'no approval or wallet state in the body');
  assert.deepEqual(counts(), before, 'no booking, seat, group, member, journal, or ledger row written');
});
