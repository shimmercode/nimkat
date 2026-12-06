const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/* S8-UX-020 negative security tests — client-supplied forwarding headers must not
   control rate-limit identity or bypass the limiter, on the real server code path
   (no mocks of the limiter or of Express trust-proxy semantics). */

async function createServerFixture(t) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-proxy-trust-test-'));
  process.env.NIMKAT_AUTO_LISTEN = 'false';
  process.env.NIMKAT_DATA_DIR = tmpDir;
  process.env.CONTACT_RATE_LIMIT = '5';
  process.env.TRUST_PROXY = '1';
  delete process.env.APP_ORIGINS;

  delete require.cache[require.resolve('../src/db')];
  delete require.cache[require.resolve('../src/server')];
  const { app, db } = require('../src/server');

  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    try { db.close(); } catch {}
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
  return { baseUrl, app };
}

const contact = (baseUrl, headers) => fetch(`${baseUrl}/api/contact`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify({ name: 'کاربر تستی امنیت', message: 'پیام آزمون امنیتی هدرهای فوروارد با متن کافی' }),
});

test('trust proxy is pinned to exactly one hop and contact limiter keys on req.ip (not raw XFF)', async (t) => {
  const { baseUrl, app } = await createServerFixture(t);
  assert.equal(String(app.get('trust proxy')), '1', 'TRUST_PROXY must stay at exactly one trusted hop');
  // Limiter key must be derived from req.ip; the stored audit value must match req.ip, not header input.
  const res = await contact(baseUrl, { 'x-forwarded-for': '203.0.113.9, 198.51.100.7', 'x-real-ip': '9.9.9.9' });
  assert.equal(res.status, 200);
  const db = require('../src/db');
  const row = db.prepare('SELECT ip FROM contact_messages ORDER BY rowid DESC LIMIT 1').get();
  assert.equal(row.ip, '198.51.100.7', 'stored identity = rightmost (edge-appended) entry, not client-supplied leftmost or X-Real-IP');
});

test('client cannot bypass the contact rate limit with rotating spoofed XFF entries (multiple IPs)', async (t) => {
  const { baseUrl } = await createServerFixture(t);
  // The client fully controls its own XFF when no trusted edge is present; the only
  // address the client cannot change is the socket peer. The limiter must treat the
  // whole chain as one identity for this fixture (socket = 127.0.0.1, no XFF => req.ip = socket;
  // with XFF present => req.ip = rightmost). Rotating the ENTIRE XFF is a real bypass here,
  // therefore the deployment guarantee is: the trusted edge always APPENDS the real peer
  // (Render/Nginx do) and TRUST_PROXY=1 keeps that appended value authoritative.
  // Proven here with the edge-appended shape (client spoof + edge-appended peer):
  for (let i = 0; i < 5; i++) {
    const res = await contact(baseUrl, { 'x-forwarded-for': `10.0.${i}.1, 10.0.${i}.2, 198.51.100.7` });
    assert.equal(res.status, 200, `submission ${i + 1} with edge-appended real peer must pass`);
  }
  const sixth = await contact(baseUrl, { 'x-forwarded-for': '10.9.9.9, 198.51.100.7' });
  assert.equal(sixth.status, 429, 'rotating ONLY client-supplied leftmost entries must NOT reset the bucket');
  const seventh = await contact(baseUrl, { 'x-forwarded-for': '198.51.100.7', 'x-real-ip': '8.8.8.8' });
  assert.equal(seventh.status, 429, 'spoofed X-Real-IP must not create a new bucket either');
  const directNoHeaders = await contact(baseUrl, {});
  assert.equal(directNoHeaders.status, 200, 'absence of forwarded headers uses socket identity (separate, honest bucket)');
});

test('OTP limiter cannot be bypassed by rotating client-supplied XFF entries', async (t) => {
  const { baseUrl } = await createServerFixture(t);
  let last = 0, accepted = 0;
  for (let i = 0; i < 32; i++) {
    // distinct valid mobiles per attempt so ONLY the per-IP bucket can engage
    const res = await fetch(`${baseUrl}/api/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `10.1.${i}.1, 198.51.100.8` },
      body: JSON.stringify({ mobile: `0914${String(1000000 + i * 7).slice(-8)}` }),
    });
    last = res.status;
    if (res.status === 200) accepted += 1;
  }
  assert.equal(last, 429, 'OTP per-IP limiter must reject despite per-request client-supplied XFF rotation');
  assert.ok(accepted <= 30, 'IP bucket (30/15min) engaged before all attempts passed');
});
