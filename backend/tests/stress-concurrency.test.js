const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/* Concurrency stress tests: financial double-spend, duplicate-submit idempotency,
   optimistic-version race on publishing. All synthetic, fixture-isolated. */

async function createFullServerFixture(t) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-concurrency-test-'));
  process.env.NIMKAT_AUTO_LISTEN = 'false';
  process.env.NIMKAT_DATA_DIR = tmpDir;
  delete process.env.NIMKAT_OTP_IP_LIMIT;
  delete process.env.NIMKAT_OTP_MOBILE_LIMIT;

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

  const loginAs = async (mobile, role = 'student') => {
    const reqOtp = await fetch(`${baseUrl}/api/auth/otp/request`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ mobile }),
    });
    assert.equal(reqOtp.status, 200);
    const otpData = await reqOtp.json();
    const verifyRes = await fetch(`${baseUrl}/api/auth/otp/verify`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ mobile, code: otpData.devCode, role }),
    });
    assert.equal(verifyRes.status, 200);
    const setCookies = verifyRes.headers.getSetCookie ? verifyRes.headers.getSetCookie() : [verifyRes.headers.get('set-cookie')];
    const jar = {};
    for (const raw of setCookies) {
      const pair = String(raw || '').split(';')[0];
      const eq = pair.indexOf('=');
      if (eq > 0) { const k = pair.slice(0, eq).trim(); const v = pair.slice(eq + 1).trim(); if (v) jar[k] = v; }
    }
    return {
      cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '),
      csrf: jar.nk_csrf,
    };
  };

  const post = async (path, body, sess) => fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl, ...(sess ? { Cookie: sess.cookie, 'X-CSRF-Token': sess.csrf } : {}) },
    body: JSON.stringify(body),
  });

  const creditLedger = (account, amountRial, reference) => {
    db.transaction(() => {
      const id = require('node:crypto').randomUUID();
      db.prepare('INSERT INTO ledger_journals (id,reference,kind,created_at) VALUES (?,?,?,?)').run(id, reference, 'test_seed', Date.now());
      db.prepare('INSERT INTO ledger_entries (journal_id,account,amount_rial) VALUES (?,?,?)').run(id, account, amountRial);
    })();
  };

  return { baseUrl, db, loginAs, post, creditLedger };
}

test('concurrent withdrawals cannot double-spend the same balance', async (t) => {
  const f = await createFullServerFixture(t);
  const teacher = await f.loginAs('09125000001', 'teacher');
  const userId = f.db.prepare("SELECT id FROM users WHERE mobile='09125000001'").get().id;
  const account = `teacher:${userId}`;
  f.creditLedger(account, 2_000_000, `seed:${userId}`); // 200,000 toman

  // five independent withdrawal attempts racing for the whole balance
  const results = await Promise.all(
    Array.from({ length: 5 }, (_, i) => f.post('/api/withdrawals',
      { source: 'teacher', amountToman: 200000, key: `race-key-${String(i).padStart(12, '0')}-x`, iban: 'IR062960000000100324200001' }, teacher)
      .then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) })))
  );

  const ok = results.filter((r) => r.status === 201);
  const refused = results.filter((r) => r.status === 402);
  assert.equal(ok.length, 1, `exactly one withdrawal may succeed — got ${results.map((r) => r.status)}`);
  assert.equal(refused.length, 4, 'the rest must be refused for insufficient balance');

  const balance = f.db.prepare('SELECT COALESCE(SUM(amount_rial),0) n FROM ledger_entries WHERE account=?').get(account).n;
  assert.equal(balance, 0, 'balance must be exactly consumed once');
  const rows = f.db.prepare('SELECT COUNT(*) n FROM withdrawal_requests WHERE user_id=?').get(userId).n;
  assert.equal(rows, 1, 'only one withdrawal request row');
});

test('duplicate withdrawal submit (same idempotency key) creates a single operation', async (t) => {
  const f = await createFullServerFixture(t);
  const teacher = await f.loginAs('09125000002', 'teacher');
  const userId = f.db.prepare("SELECT id FROM users WHERE mobile='09125000002'").get().id;
  f.creditLedger(`teacher:${userId}`, 20_000_000, `seed:${userId}`); // plenty

  const results = await Promise.all(
    Array.from({ length: 4 }, () => f.post('/api/withdrawals',
      { source: 'teacher', amountToman: 500000, key: 'same-key-000000000001-x', iban: 'IR062960000000100324200001' }, teacher)
      .then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) })))
  );

  const ids = results.filter((r) => r.status === 201).map((r) => r.body.id);
  assert.equal(ids.length, 4, 'idempotent replay returns success for every duplicate submit');
  assert.equal(new Set(ids).size, 1, 'all responses reference the same single operation');
  const rows = f.db.prepare('SELECT COUNT(*) n FROM withdrawal_requests WHERE user_id=? AND request_key=?').get(userId, 'same-key-000000000001-x').n;
  assert.equal(rows, 1, 'exactly one request row exists');
  const journals = f.db.prepare("SELECT COUNT(*) n FROM ledger_journals WHERE kind='withdrawal_reserve'").get().n
    + f.db.prepare("SELECT COUNT(*) n FROM ledger_journals WHERE reference LIKE 'withdrawal:%'").get().n;
  const balance = f.db.prepare('SELECT COALESCE(SUM(amount_rial),0) n FROM ledger_entries WHERE account=?').get(`teacher:${userId}`).n;
  assert.equal(balance, 20_000_000 - 5_000_000 * 10 / 10 * 1, 'balance debited exactly once (5,000,000 rial)');
});

test('concurrent publish of the same blog draft: optimistic version allows exactly one winner', async (t) => {
  const f = await createFullServerFixture(t);
  const admin = await f.loginAs('09125000003', 'student');
  f.db.prepare("UPDATE users SET role='admin' WHERE mobile='09125000003'").run();
  const created = await f.post('/api/admin/blog', {
    title: 'مقالهٔ مسابقهٔ نسخه', slug: 'version-race-probe', excerpt: 'خلاصهٔ مقاله برای آزمون مسابقهٔ نسخه در انتشار', category: 'آزمون',
    author: 'تست', cover: 'study', coverAlt: 'alt', tags: [], seoTitle: 'سئو', seoDescription: 'توضیح',
    sections: [{ heading: 'سر', type: 'text', text: 'متن آزمون نسخه با طول کافی برای اعتبارسنجی.' }],
    faq: [],
  }, admin);
  assert.equal(created.status, 201);
  const { id } = await created.json();

  const attempts = await Promise.all(
    Array.from({ length: 3 }, () => f.post(`/api/admin/blog/${id}/publish`, { version: 1 }, admin)
      .then(async (r) => r.status))
  );
  assert.equal(attempts.filter((s) => s === 200).length, 1, `exactly one publish wins — got ${attempts}`);
  assert.equal(attempts.filter((s) => s === 409).length, 2, 'stale versions are rejected with 409');
});
