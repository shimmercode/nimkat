// Stage 6.3: parent-child ownership. Real server.js, isolated temp data dir, synthetic users only.
// Parent role is never self-selected (Stage 5): parents are set in the DB here, as an admin would.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage6-parent-'));
process.env.NIMKAT_DATA_DIR = DATA_DIR;
process.env.NIMKAT_AUTO_LISTEN = 'false';
process.env.NODE_ENV = 'test';
const { app, db } = require('../src/server');

let server; let base;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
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
    return { status: r.status, data };
  };
  return { jar, get: (r) => request('GET', r), post: (r, b) => request('POST', r, b ?? {}) };
}
let seq = 0;
async function signIn(role = 'student') {
  const c = client();
  const mobile = `0915${String(7300000 + (++seq)).padStart(7, '0')}`;
  const req = await c.post('/auth/otp/request', { mobile });
  assert.equal(req.status, 200);
  const ver = await c.post('/auth/otp/verify', { mobile, code: req.data.devCode });
  assert.equal(ver.status, 200);
  if (role !== 'student') db.prepare('UPDATE users SET role=? WHERE id=?').run(role, ver.data.user.id);
  return { client: c, id: ver.data.user.id };
}
async function invite(student, scopes = ['schedule'], consent = true) {
  return student.client.post('/family/invitations', { scopes, consent });
}

test('student invitation -> parent accepts -> parent reads only the linked child (positive control)', async () => {
  const s = await signIn(); const p = await signIn('parent');
  const inv = await invite(s);
  assert.equal(inv.status, 201);
  const acc = await p.client.post('/family/accept', { token: inv.data.token });
  assert.equal(acc.status, 201);
  const child = await p.client.get(`/parent/students/${s.id}`);
  assert.equal(child.status, 200, 'linked parent can read the child');
});

test('invitation cannot be accepted twice (replay by a second parent) and cannot be accepted by a student or teacher', async () => {
  const s = await signIn(); const p1 = await signIn('parent'); const p2 = await signIn('parent');
  const inv = await invite(s);
  assert.equal((await p1.client.post('/family/accept', { token: inv.data.token })).status, 201);
  assert.equal((await p2.client.post('/family/accept', { token: inv.data.token })).status, 409, 'replay refused');
  const other = await signIn();
  assert.equal((await other.client.post('/family/accept', { token: inv.data.token })).status, 403, 'student cannot accept');
  const teacher = await signIn('teacher');
  assert.equal((await teacher.client.post('/family/accept', { token: inv.data.token })).status, 403, 'teacher cannot accept');
});

test('expired and revoked invitations are refused', async () => {
  const s = await signIn(); const p = await signIn('parent');
  const expired = await invite(s);
  db.prepare('UPDATE parent_invitations SET expires_at=? WHERE id=?').run(Date.now() - 1000, expired.data.id);
  assert.equal((await p.client.post('/family/accept', { token: expired.data.token })).status, 409);
  const revoked = await invite(s);
  assert.equal((await s.client.post(`/family/invitations/${revoked.data.id}/revoke`, {})).status, 200);
  assert.equal((await p.client.post('/family/accept', { token: revoked.data.token })).status, 409);
});

test('forged child id, another parent link and unauthenticated access return 404/401, never another child record', async () => {
  const childA = await signIn(); const childB = await signIn(); const p = await signIn('parent');
  const invA = await invite(childA);
  await p.client.post('/family/accept', { token: invA.data.token });
  assert.equal((await p.client.get(`/parent/students/${childB.id}`)).status, 404, 'unlinked child id refused');
  assert.equal((await p.client.get('/parent/students/not-a-number')).status, 404);
  assert.equal((await p.client.get(`/parent/students/${childA.id}`)).status, 200);
  const anon = await fetch(`${base}/parent/students/${childA.id}`);
  assert.equal(anon.status, 401);
});

test('scope limits hold: a reports-only link does not expose schedule data', async () => {
  const s = await signIn(); const p = await signIn('parent');
  const inv = await invite(s, ['reports']);
  await p.client.post('/family/accept', { token: inv.data.token });
  const r = await p.client.get(`/parent/students/${s.id}`);
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.scopes, ['reports'], 'response carries exactly the granted scope');
  assert.ok(Array.isArray(r.data.occurrences), 'occurrences key present');
  assert.deepEqual(r.data.occurrences, [], 'schedule not disclosed without the schedule scope');
  assert.ok(Array.isArray(r.data.reports), 'reports key present (scope granted)');
});

test('a parent cannot revoke a link they do not belong to; the linked parent can revoke, then loses access', async () => {
  const s = await signIn(); const p = await signIn('parent'); const stranger = await signIn('parent');
  const inv = await invite(s);
  await p.client.post('/family/accept', { token: inv.data.token });
  const links = (await p.client.get('/family')).data.links;
  const linkId = links[0].id; const version = links[0].version;
  assert.equal((await stranger.client.post(`/family/links/${linkId}/revoke`, { version })).status, 404, 'unrelated parent refused');
  assert.equal((await p.client.get(`/parent/students/${s.id}`)).status, 200, 'link still active after refused attempt');
  assert.equal((await p.client.post(`/family/links/${linkId}/revoke`, { version })).status, 200);
  assert.equal((await p.client.get(`/parent/students/${s.id}`)).status, 404, 'access ends immediately after revocation');
});

test('parents cannot create invitations or see the student invitation list; invitations require explicit consent', async () => {
  const s = await signIn(); const p = await signIn('parent');
  assert.equal((await p.client.post('/family/invitations', { scopes: ['schedule'], consent: true })).status, 403);
  assert.deepEqual((await p.client.get('/family')).data.invitations, []);
  assert.equal((await invite(s, ['schedule'], false)).status, 400, 'no consent, no invitation');
  assert.equal((await invite(s, ['files', 'unknown-scope'])).status, 400);
});
