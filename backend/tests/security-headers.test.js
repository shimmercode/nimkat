const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

async function createServerFixture(t) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-sec-headers-'));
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

  return { baseUrl };
}

test('security baseline headers: nosniff + Referrer-Policy on success and error responses', async (t) => {
  const { baseUrl } = await createServerFixture(t);

  for (const path of ['/api/health', '/api/classes', '/definitely-not-a-route']) {
    const res = await fetch(`${baseUrl}${path}`);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff', `nosniff on ${path}`);
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin', `referrer-policy on ${path}`);
    await res.arrayBuffer();
  }
});
