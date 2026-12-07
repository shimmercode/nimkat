const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/* Regression tests for stress findings STRESS-1/STRESS-2:
   - an externally locked database (SQLITE_BUSY) must surface as retryable 503 with a clean Persian message
   - malformed JSON and oversized bodies must surface as clean Persian errors, not library internals. */

async function createFullServerFixture(t) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-transient-errors-'));
  process.env.NIMKAT_AUTO_LISTEN = 'false';
  process.env.NIMKAT_DATA_DIR = tmpDir;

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

  return { baseUrl, db };
}

test('SQLITE_BUSY under an external writer lock returns retryable 503 with a clean Persian message', async (t) => {
  const { baseUrl, db } = await createFullServerFixture(t);
  const Database = require('better-sqlite3');
  const external = new Database(db.name);
  external.pragma('busy_timeout=0');
  external.exec('BEGIN EXCLUSIVE');

  const res = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({ name: 'کاربر آزمون قفل', email: 'busy@test.local', message: 'پیام آزمون رفتار قفل دیتابیس در مسیر نوشتن.' }),
  });
  const body = await res.json();

  external.exec('ROLLBACK');
  external.close();

  assert.equal(res.status, 503, `locked DB must map to 503 — got ${res.status}`);
  assert.equal(body.error, 'سرویس در لحظه پرمخاطب است؛ چند لحظه بعد دوباره تلاش کنید.');
  assert.equal(body.code, 'BUSY');
  assert.ok(!/stack|SqliteError|node_modules/.test(JSON.stringify(body)), 'no internals leaked');
});

test('malformed JSON body returns 400 with a Persian message, not the library error', async (t) => {
  const { baseUrl } = await createFullServerFixture(t);
  const res = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: '{"name":broken',
  });
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.equal(body.error, 'بدنهٔ درخواست JSON معتبر نیست.');
  assert.equal(body.code, 'BAD_JSON');
  assert.ok(!/Unexpected token/i.test(JSON.stringify(body)), 'library internals must not surface');
});

test('oversized JSON body returns 413 with a Persian message', async (t) => {
  const { baseUrl } = await createFullServerFixture(t);
  const res = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({ name: 'کاربر حجم زیاد', email: 'big@test.local', message: 'ح'.repeat(300000) }),
  });
  const body = await res.json();
  assert.equal(res.status, 413);
  assert.equal(body.error, 'حجم درخواست بیش از حد مجاز است.');
  assert.equal(body.code, 'TOO_LARGE');
});
