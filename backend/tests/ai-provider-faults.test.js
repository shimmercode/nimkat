const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');

/* AI provider fault injection: a mock Ollama is driven through every failure mode and
   the assistant must degrade to the explicit fallback — never a fake success, never a hang. */

let mockMode = 'ok';
let mockPort = 0;
const mockServer = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    res.setHeader('Content-Type', 'application/json');
    if (mockMode === 'http500') { res.writeHead(500); res.end('boom'); return; }
    if (mockMode === 'http429') { res.writeHead(429); res.end('{"error":"rate"}'); return; }
    if (mockMode === 'invalid-json') { res.writeHead(200); res.end('<not-json>'); return; }
    if (mockMode === 'empty-content') { res.writeHead(200); res.end(JSON.stringify({ message: { content: '   ' } })); return; }
    if (mockMode === 'slow') { setTimeout(() => { res.writeHead(200); res.end(JSON.stringify({ message: { content: 'دیر اما درست' } })); }, 26500); return; }
    if (mockMode === 'huge') { res.writeHead(200); res.end(JSON.stringify({ message: { content: 'م'.repeat(20000) } })); return; }
    if (mockMode === 'special') { res.writeHead(200); res.end(JSON.stringify({ message: { content: 'پاسخ <b>خاص</b> با 👍 و "کوتیشن" و \\ بک‌اسلش' } })); return; }
    res.writeHead(200);
    res.end(JSON.stringify({ message: { content: 'پاسخ آزمون مدل' } }));
  });
});

async function createFixture(t) {
  await new Promise((r) => mockServer.listen(0, '127.0.0.1', r));
  mockPort = mockServer.address().port;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-ai-faults-'));
  process.env.NIMKAT_AUTO_LISTEN = 'false';
  process.env.NIMKAT_DATA_DIR = tmpDir;
  process.env.OLLAMA_URL = `http://127.0.0.1:${mockPort}`;
  delete require.cache[require.resolve('../src/db')];
  delete require.cache[require.resolve('../src/server')];
  const { app, db } = require('../src/server');
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    mockServer.close();
    try { db.close(); } catch {}
    fs.rmSync(tmpDir, { recursive: true, force: true });
    delete process.env.OLLAMA_URL;
  });

  const login = async (mobile, role = 'student') => {
    const q = await fetch(`${baseUrl}/api/auth/otp/request`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl }, body: JSON.stringify({ mobile }) });
    const v = await fetch(`${baseUrl}/api/auth/otp/verify`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseUrl }, body: JSON.stringify({ mobile, code: (await q.json()).devCode, role }) });
    const jar = {};
    for (const raw of v.headers.getSetCookie()) { const pair = raw.split(';')[0]; const eq = pair.indexOf('='); jar[pair.slice(0, eq)] = pair.slice(eq + 1); }
    return { cookie: Object.entries(jar).map(([k, val]) => `${k}=${val}`).join('; '), csrf: jar.nk_csrf };
  };
  return { baseUrl, db, login };
}

async function askBot(f, session, text) {
  const threadRes = await fetch(`${f.baseUrl}/api/support/threads`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: f.baseUrl, Cookie: session.cookie, 'X-CSRF-Token': session.csrf },
    body: JSON.stringify({ subject: 'آزمون' }),
  });
  assert.equal(threadRes.status, 200);
  const { thread } = await threadRes.json();
  const t0 = Date.now();
  const msg = await fetch(`${f.baseUrl}/api/support/threads/${thread.id}/messages`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: f.baseUrl, Cookie: session.cookie, 'X-CSRF-Token': session.csrf },
    body: JSON.stringify({ text }),
  });
  const elapsed = Date.now() - t0;
  assert.equal(msg.status, 200, `message endpoint must succeed — got ${msg.status}: ${await msg.text().catch(() => '')}`);
  const detail = await fetch(`${f.baseUrl}/api/support/threads/${thread.id}`, { headers: { Cookie: session.cookie, Origin: f.baseUrl } });
  const { messages } = await detail.json();
  const bot = (messages || []).filter((m) => m.kind === 'bot').pop();
  return { bot: bot?.text || '', elapsed };
}

test('assistant degrades explicitly on provider HTTP 500/429, invalid JSON and empty content', async (t) => {
  const f = await createFixture(t);
  const admin = await f.login('09126000001', 'student');
  f.db.prepare("UPDATE users SET role='admin' WHERE mobile='09126000001'").run();
  const integrations = await (await fetch(`${f.baseUrl}/api/admin/integrations`, { headers: { Cookie: admin.cookie, Origin: f.baseUrl } })).json();
  const currentVersion = (integrations.services || []).find((s) => s.name === 'support')?.version ?? 0;
  const setEngine = await fetch(`${f.baseUrl}/api/admin/integrations/support`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json', Origin: f.baseUrl, Cookie: admin.cookie, 'X-CSRF-Token': admin.csrf },
    body: JSON.stringify({ version: currentVersion, config: { enabled: true, engine: 'ollama', model: 'test-model', slaMinutes: 60, greeting: 'سلام' }, secrets: {} }),
  });
  assert.equal(setEngine.status, 200, await setEngine.text());

  const student = await f.login('09126000002', 'student');
  const fallback = 'مدل میزبانی‌شده موقتاً در دسترس نیست.';

  for (const mode of ['http500', 'http429', 'invalid-json', 'empty-content']) {
    mockMode = mode;
    const { bot } = await askBot(f, student, 'سلام، سؤال آزمون دارم');
    assert.ok(bot.startsWith(fallback), `${mode}: expected explicit fallback, got: ${bot.slice(0, 80)}`);
    assert.ok(!bot.includes('at /') && !bot.includes('stack'), `${mode}: no stack traces leaked`);
  }

  mockMode = 'ok';
  const { bot: okBot } = await askBot(f, student, 'سلام، سؤال آزمون دارم');
  assert.equal(okBot, 'پاسخ آزمون مدل', 'provider success passes through verbatim');

  mockMode = 'huge';
  const { bot: hugeBot } = await askBot(f, student, 'سلام، سؤال آزمون دارم');
  assert.ok(hugeBot.length <= 6000, 'oversized provider output is capped');

  mockMode = 'special';
  const { bot: specialBot } = await askBot(f, student, 'سلام، سؤال آزمون دارم');
  assert.ok(specialBot.includes('<b>') && specialBot.includes('👍'), 'special characters survive as plain text (UI escapes render)');
});

test('slow provider aborts at the 25s deadline and still answers with the fallback (no hang)', async (t) => {
  const f = await createFixture(t);
  const admin = await f.login('09126000011', 'student');
  f.db.prepare("UPDATE users SET role='admin' WHERE mobile='09126000011'").run();
  const integrations2 = await (await fetch(`${f.baseUrl}/api/admin/integrations`, { headers: { Cookie: admin.cookie, Origin: f.baseUrl } })).json();
  await fetch(`${f.baseUrl}/api/admin/integrations/support`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json', Origin: f.baseUrl, Cookie: admin.cookie, 'X-CSRF-Token': admin.csrf },
    body: JSON.stringify({ version: (integrations2.services || []).find((s) => s.name === 'support')?.version ?? 0, config: { enabled: true, engine: 'ollama', model: 'test-model', slaMinutes: 60, greeting: 'سلام' }, secrets: {} }),
  });
  const student = await f.login('09126000012', 'student');
  mockMode = 'slow';
  const { bot, elapsed } = await askBot(f, student, 'سلام، سؤال آزمون دارم');
  assert.ok(elapsed < 30000, `request must abort around the 25s deadline — took ${elapsed}ms`);
  assert.ok(bot.startsWith('مدل میزبانی‌شده موقتاً در دسترس نیست.'), 'fallback shown after provider timeout');
});
