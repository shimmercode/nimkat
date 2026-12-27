// Stage 6.1 parent dashboard contract: ownership, scope, revocation and isolation across every parent-reachable
// read path (family list, child detail, learning materials). Real server.js, temp data dir, synthetic users only.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage6-parent-contract-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');

let server; let base;
after(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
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
    const r = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const raw of r.headers.getSetCookie()) { const [p] = raw.split(';'); const at = p.indexOf('='); jar[p.slice(0, at)] = decodeURIComponent(p.slice(at + 1)); }
    const text = await r.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { status: r.status, data, raw: text };
  };
  return { jar, get: (r) => request('GET', r), post: (r, b) => request('POST', r, b ?? {}), put: (r, b) => request('PUT', r, b ?? {}) };
}
let seq = 0;
async function signIn(role = 'student', name = 'کاربر آزمایشی') {
  const c = client();
  const mobile = `0917${String(7600000 + (++seq)).padStart(7, '0')}`;
  const req = await c.post('/auth/otp/request', { mobile });
  assert.equal(req.status, 200);
  const ver = await c.post('/auth/otp/verify', { mobile, code: req.data.devCode });
  assert.equal(ver.status, 200);
  const id = ver.data.user.id;
  db.prepare('UPDATE users SET role=?, name=? WHERE id=?').run(role, name, id);
  return { client: c, id, name };
}

// Fixture: an approved teacher, one class occurrence, a confirmed booking for the child, and one material.
const CHILD_NAME = 'شاگرد-آزمایشی-یک';
let fixture;
async function buildFixture() {
  const teacher = await signIn('teacher', 'معلم آزمایشی');
  db.prepare("INSERT INTO teachers (id,name) VALUES (9001,'معلم آزمایشی')").run();
  db.prepare("INSERT INTO teacher_accounts (user_id,teacher_id,status,bio,subject,version,created_at) VALUES (?,9001,'approved','ب','ریاضی',1,?)").run(teacher.id, Date.now());
  db.prepare("INSERT INTO classes (id,title,teacher_id) VALUES (9001,'کلاس آزمایشی',9001)").run();
  const now = Date.now();
  const occ = db.prepare("INSERT INTO class_occurrences (class_id,teacher_id,starts_at,ends_at,status,created_at) VALUES (9001,9001,?,?,'scheduled',?)").run(now + 86400000, now + 86400000 + 3600000, now).lastInsertRowid;
  const child = await signIn('student', CHILD_NAME);
  const bk = db.prepare("INSERT INTO bookings (user_id,class_id,sessions,people,seats,friends,gross,discount,total,per_person,status,schema_version) VALUES (?,9001,1,1,'[]','[]',0,0,0,0,'confirmed',2)").run(child.id).lastInsertRowid;
  db.prepare('INSERT INTO booking_occurrences (booking_id,occurrence_id) VALUES (?,?)').run(bk, occ);
  db.prepare("INSERT INTO learning_materials (id,occurrence_id,owner_id,name,mime,size,sha256,body,created_at) VALUES ('mat-1',?,?,'جزوه','application/pdf',3,'x',?,?)")
    .run(occ, teacher.id, Buffer.from('abc'), now);
  fixture = { teacher, child, occ };
}

// One setup hook, in order: start the real server, then build the shared fixture.
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
  await buildFixture();
});

async function link(student, parent, scopes) {
  const inv = await student.client.post('/family/invitations', { scopes, consent: true });
  assert.equal(inv.status, 201, 'invitation created with consent');
  const acc = await parent.client.post('/family/accept', { token: inv.data.token });
  assert.equal(acc.status, 201, 'parent accepted');
  return { inviteId: inv.data.id, linkId: acc.data.id };
}

test('materials: linked parent with files scope reads the child material; the grant is per child and per scope', async () => {
  const parent = await signIn('parent');
  await link(fixture.child, parent, ['files']);
  const list = await parent.client.get(`/materials?occurrenceId=${fixture.occ}`);
  assert.equal(list.status, 200, 'positive control: linked parent with files scope');
  assert.deepEqual(list.data.materials.map((m) => m.id), ['mat-1']);
  const dl = await parent.client.get('/materials/mat-1/download');
  assert.equal(dl.status, 200);
  assert.equal(dl.raw, 'abc');
});

test('materials: a parent whose only grant is reports (no files scope) cannot list or download the material', async () => {
  const parent = await signIn('parent');
  await link(fixture.child, parent, ['reports']);
  assert.equal((await parent.client.get(`/materials?occurrenceId=${fixture.occ}`)).status, 404);
  assert.equal((await parent.client.get('/materials/mat-1/download')).status, 404);
  assert.equal((await parent.client.get('/materials/sessions')).data.sessions.length, 0, 'no sessions listed without files scope');
});

test('materials: a parent with no link at all is refused, and the material list stays empty for them', async () => {
  const stranger = await signIn('parent');
  assert.equal((await stranger.client.get(`/materials?occurrenceId=${fixture.occ}`)).status, 404);
  assert.equal((await stranger.client.get('/materials/mat-1/download')).status, 404);
  assert.deepEqual((await stranger.client.get('/materials/mine')).data.materials, []);
});

test('revocation: student revoking the link ends material access for the parent immediately', async () => {
  const parent = await signIn('parent');
  const { linkId } = await link(fixture.child, parent, ['files']);
  assert.equal((await parent.client.get('/materials/mat-1/download')).status, 200, 'access before revocation');
  const family = await fixture.child.client.get('/family?offset=0');
  const version = family.data.links.find((l) => l.id === linkId).version;
  assert.equal((await fixture.child.client.post(`/family/links/${linkId}/revoke`, { version })).status, 200);
  assert.equal((await parent.client.get('/materials/mat-1/download')).status, 404, 'no access after revocation');
  assert.equal((await parent.client.get(`/parent/students/${fixture.child.id}`)).status, 404, 'child detail also ends');
});

test('revocation: the owner revoking a material removes it for linked parents immediately (approved owner passes the gate)', async () => {
  const parent = await signIn('parent');
  await link(fixture.child, parent, ['files']);
  assert.equal((await parent.client.get('/materials/mat-1/download')).status, 200);
  assert.equal((await fixture.teacher.client.post('/materials/mat-1/revoke', {})).status, 200);
  assert.equal((await parent.client.get('/materials/mat-1/download')).status, 404);
});

test('isolation: family lists and child details never cross parents', async () => {
  const p1 = await signIn('parent');
  const p2 = await signIn('parent');
  const c2 = await signIn('student', 'شاگرد آزمایشی دو');
  await link(c2, p2, ['schedule']);
  const p1View = await p1.client.get('/family?offset=0');
  assert.equal(p1View.status, 200);
  assert.equal(p1View.data.links.length, 0);
  const p2View = await p2.client.get('/family?offset=0');
  assert.deepEqual(p2View.data.links.map((l) => l.user_id), [c2.id]);
  assert.equal((await p1.client.get(`/parent/students/${c2.id}`)).status, 404, 'no access to another parent\'s child');
  assert.equal((await p2.client.get(`/parent/students/${fixture.child.id}`)).status, 404, 'no access to a child linked to nobody on this parent');
});

test('invitation ownership: a different student cannot revoke someone else\'s invitation', async () => {
  const owner = await signIn('student');
  const other = await signIn('student');
  const inv = await owner.client.post('/family/invitations', { scopes: ['schedule'], consent: true });
  assert.equal(inv.status, 201);
  assert.equal((await other.client.post(`/family/invitations/${inv.data.id}/revoke`, {})).status, 404);
  const parent = await signIn('parent');
  assert.equal((await parent.client.post('/family/accept', { token: inv.data.token })).status, 201, 'invitation still usable');
});

test('own account vs child data: a parent\'s own identity is returned by /auth/me and the panel, and never carries the child\'s name', async () => {
  const parent = await signIn('parent', 'والد آزمایشی');
  await link(fixture.child, parent, ['schedule']);
  const me = await parent.client.get('/auth/me');
  assert.equal(me.data.user.id, parent.id);
  assert.equal(me.data.user.role, 'parent');
  const panel = await parent.client.get('/panel/student');
  assert.equal(panel.status, 200);
  assert.ok(!panel.raw.includes(CHILD_NAME), 'the panel returns the parent\'s own record, not the child\'s');
  const child = await parent.client.get(`/parent/students/${fixture.child.id}`);
  assert.equal(child.status, 200);
  assert.equal(child.data.student.name, CHILD_NAME, 'child data is returned only through the authorized relationship');
});
