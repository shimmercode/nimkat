const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

async function createFullServerFixture(t) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-contact-test-'));
  process.env.NIMKAT_AUTO_LISTEN = 'false';
  process.env.NIMKAT_DATA_DIR = tmpDir;
  process.env.CONTACT_RATE_LIMIT = '5';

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

  async function loginAs(mobile = '09120000000', role = 'admin') {
    const reqOtp = await fetch(`${baseUrl}/api/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ mobile }),
    });
    assert.equal(reqOtp.status, 200);
    const otpData = await reqOtp.json();
    const verifyRes = await fetch(`${baseUrl}/api/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ mobile, code: otpData.devCode, role }),
    });
    assert.equal(verifyRes.status, 200);
    const setCookies = verifyRes.headers.getSetCookie ? verifyRes.headers.getSetCookie() : [verifyRes.headers.get('set-cookie')];
    const cookieMap = {};
    for (const raw of setCookies) {
      const pair = String(raw || '').split(';')[0];
      const eq = pair.indexOf('=');
      if (eq > 0) { const k = pair.slice(0, eq).trim(); const v = pair.slice(eq + 1).trim(); if (v) cookieMap[k] = v; }
    }
    return Object.entries(cookieMap).map(([k, v]) => `${k}=${v}`).join('; ');
  }

  return { baseUrl, db, loginAs };
}

test('page schema validation accepts the S8 builder blocks and rejects unknown ones', async (t) => {
  const { baseUrl } = await createFullServerFixture(t);
  const { validSchema } = require('../src/modules/content/schema');
  const mk = (type) => ({
    root: {
      id: 'root', type: 'page', props: { title: 'x' },
      style: { desktop: {}, tablet: {}, mobile: {} },
      children: [{ id: 'b1', type, props: {}, style: { desktop: {}, tablet: {}, mobile: {} }, children: [] }],
    },
  });
  for (const type of ['intro-video', 'video', 'accordion', 'gallery', 'cta-media', 'contact-form']) {
    assert.equal(validSchema(mk(type)), true, `${type} must be allowed`);
  }
  assert.equal(validSchema(mk('evil-script')), false);
});

test('public contact endpoint validates, stores and rate limits; admin can list', async (t) => {
  const { baseUrl, loginAs } = await createFullServerFixture(t);

  // invalid name
  let res = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({ name: 'ا', message: 'یک پیام کامل برای تست' }),
  });
  assert.equal(res.status, 400);

  // invalid phone (persian digits but wrong length)
  res = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({ name: 'سارا محمدی', phone: '۰۹۱۲', message: 'یک پیام کامل برای تست' }),
  });
  assert.equal(res.status, 400);

  // too-short message
  res = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({ name: 'سارا محمدی', message: 'کوتاه' }),
  });
  assert.equal(res.status, 400);

  // valid submissions up to the limit
  for (let i = 0; i < 5; i++) {
    res = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'کاربر تستی', phone: '۰۹۱۲۱۱۱۲۲۳۳', message: `پیام شماره ${i + 1} برای آزمون خودکار فرم تماس` }),
    });
    assert.equal(res.status, 200, `submission ${i + 1} should pass`);
  }

  // 6th submission from the same IP is rate limited
  res = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({ name: 'کاربر تستی', message: 'پیام شماره ۶ که باید رد شود' }),
  });
  assert.equal(res.status, 429);

  // anonymous admin listing is rejected
  res = await fetch(`${baseUrl}/api/contact-messages`, { headers: { Origin: baseUrl } });
  assert.equal(res.status, 401);

  // admin listing works and contains the stored messages
  const cookie = await loginAs();
  res = await fetch(`${baseUrl}/api/contact-messages`, { headers: { Origin: baseUrl, Cookie: cookie } });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.messages.length, 5);
  assert.equal(data.messages[0].phone, '09121112233');
});
