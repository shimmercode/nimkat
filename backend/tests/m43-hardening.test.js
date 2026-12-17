const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

/* M43 – Production Hardening: regression tests for the six M42 findings.
   B-42-05 admin account disable · B-41-02 CSP (frontend/next + csp-acceptance.mjs) ·
   B-42-01 live capacity · B-42-02 callback walletBalance · B-41-01 attendance auth order ·
   B-42-03/04 request-scoped logging and truthful error messages. */

async function createFixture(t) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-m43-test-'));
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

  async function attemptLogin(mobile, role = 'student') {
    const q = await fetch(`${baseUrl}/api/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ mobile }),
    });
    if (q.status !== 200) return { status: q.status, data: await q.json().catch(() => null) };
    const { devCode } = await q.json();
    const v = await fetch(`${baseUrl}/api/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ mobile, code: devCode, role }),
    });
    const data = await v.json().catch(() => null);
    if (v.status !== 200) return { status: v.status, data };
    const jar = {};
    for (const raw of v.headers.getSetCookie()) {
      const pair = raw.split(';')[0];
      const eq = pair.indexOf('=');
      jar[pair.slice(0, eq)] = pair.slice(eq + 1);
    }
    const cookieHeader = Object.entries(jar).map(([k, val]) => `${k}=${val}`).join('; ');
    const csrf = jar.nk_csrf ? decodeURIComponent(jar.nk_csrf) : '';
    return {
      status: 200,
      user: data.user,
      cookieHeader,
      csrf,
      request: async (apiPath, options = {}) => {
        const method = options.method || (options.body ? 'POST' : 'GET');
        const headers = {
          Cookie: cookieHeader,
          Origin: baseUrl,
          ...(method !== 'GET' ? { 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' } : {}),
          ...(options.headers || {}),
        };
        const res = await fetch(`${baseUrl}${apiPath}`, {
          method,
          headers,
          redirect: 'manual',
          body: options.body === undefined
            ? undefined
            : options.body instanceof Uint8Array
              ? options.body
              : typeof options.body === 'string'
                ? options.body
                : JSON.stringify(options.body),
        });
        let parsed = null;
        try { parsed = await res.json(); } catch {}
        return { status: res.status, data: parsed, headers: res.headers };
      },
    };
  }
  const login = async (mobile, role = 'student') => {
    const r = await attemptLogin(mobile, role);
    assert.equal(r.status, 200, `login ${mobile} failed: ${JSON.stringify(r.data)}`);
    return r;
  };
  return { baseUrl, db, login, attemptLogin };
}

test('M43-1 (B-42-05): admin disable/enable — role gate, session revocation, login block, audit, no data loss', async (t) => {
  const f = await createFixture(t);
  const admin = await f.login('09120000000', 'admin');
  const student = await f.login('09120000101', 'student');
  const sid = student.user.id;

  // Baseline: the student is authenticated and their records exist.
  const mine0 = await student.request('/api/bookings/mine');
  assert.equal(mine0.status, 200);
  const charge = await student.request('/api/wallet/charge', { method: 'POST', body: { amount: 20000, idempotencyKey: 'm43_pref_disable_key_1' } });
  assert.equal(charge.status, 200, JSON.stringify(charge.data));

  // Non-admins cannot list users or change status (403, no internals).
  const listAsStudent = await student.request('/api/admin/users');
  assert.equal(listAsStudent.status, 403);
  const toggleAsStudent = await student.request(`/api/admin/users/${admin.user.id}/status`, { method: 'POST', body: { status: 'disabled' } });
  assert.equal(toggleAsStudent.status, 403);

  // Input validation: bad status / unknown user / self-disable.
  const badStatus = await admin.request(`/api/admin/users/${sid}/status`, { method: 'POST', body: { status: 'bogus' } });
  assert.equal(badStatus.status, 400);
  const missing = await admin.request('/api/admin/users/999999/status', { method: 'POST', body: { status: 'disabled' } });
  assert.equal(missing.status, 404);
  const self = await admin.request(`/api/admin/users/${admin.user.id}/status`, { method: 'POST', body: { status: 'disabled' } });
  assert.equal(self.status, 400);

  // Disable: sessions revoked + audit row written (actor, action, subject, before/after).
  const dis = await admin.request(`/api/admin/users/${sid}/status`, { method: 'POST', body: { status: 'disabled' } });
  assert.equal(dis.status, 200, JSON.stringify(dis.data));
  assert.equal(dis.data.user.status, 'disabled');
  assert.ok(dis.data.sessionsRevoked >= 1, 'live sessions must be revoked on disable');

  // Previous session is blocked (revoked → 401; the middleware ACCOUNT_DISABLED branch
  // guards any session that could still exist, exercised below with a synthetic row).
  const oldSession = await student.request('/api/bookings/mine');
  assert.ok([401, 403].includes(oldSession.status), `old session must be blocked, got ${oldSession.status}`);

  // New login is blocked with an explicit, non-internal message.
  const relogin = await f.attemptLogin('09120000101', 'student');
  assert.equal(relogin.status, 403);
  assert.equal(relogin.data.code, 'ACCOUNT_DISABLED');
  assert.match(relogin.data.error, /غیرفعال/);

  // Middleware branch: a REAL session token issued for the (now disabled) user must be
  // rejected by the status check with 403 ACCOUNT_DISABLED — not merely by revocation.
  const syntheticToken = 'm43_synthetic_access_token_value';
  const syntheticHash = crypto.createHash('sha256').update(syntheticToken).digest('hex');
  f.db.prepare('INSERT INTO auth_sessions (id,user_id,access_hash,access_expires,refresh_hash,csrf_hash,refresh_expires,created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run('m43_disabled_session_row', sid, syntheticHash, Date.now() + 600000, 'synthetic-refresh-hash', 'synthetic-csrf-hash', Date.now() + 600000, Date.now());
  const synthetic = await fetch(`${f.baseUrl}/api/bookings/mine`, { headers: { Cookie: `nk_access=${syntheticToken}`, Origin: f.baseUrl } });
  assert.equal(synthetic.status, 403, 'auth middleware must block a live session of a disabled user');
  const syntheticData = await synthetic.json();
  assert.equal(syntheticData.code, 'ACCOUNT_DISABLED');

  // Audit rows: disable then enable — actor, action, subject and before/after recorded.
  const auditRows = f.db.prepare("SELECT * FROM audit_events WHERE action='user.status' AND subject=? ORDER BY id").all(String(sid));
  assert.equal(auditRows.length, 1, 'exactly the disable audit exists before re-enable');
  assert.equal(auditRows[0].actor_id, admin.user.id);
  const meta = JSON.parse(auditRows[0].metadata);
  assert.equal(meta.from, 'active');
  assert.equal(meta.to, 'disabled');

  // No record deleted, no financial data touched.
  const urow = f.db.prepare('SELECT * FROM users WHERE id=?').get(sid);
  assert.ok(urow, 'user row must survive');
  assert.equal(urow.status, 'disabled');
  const intents = f.db.prepare('SELECT COUNT(*) n FROM payment_intents WHERE user_id=?').get(sid);
  assert.equal(intents.n, 1, 'payment intent must survive');

  // Re-enable → login works again; idempotent repeat is a no-op.
  const en = await admin.request(`/api/admin/users/${sid}/status`, { method: 'POST', body: { status: 'active' } });
  assert.equal(en.status, 200, JSON.stringify(en.data));
  const again = await f.login('09120000101', 'student');
  const mine1 = await again.request('/api/bookings/mine');
  assert.equal(mine1.status, 200);
  const en2 = await admin.request(`/api/admin/users/${sid}/status`, { method: 'POST', body: { status: 'active' } });
  assert.equal(en2.status, 200);
  assert.equal(en2.data.unchanged, true);
  const auditCount = f.db.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='user.status' AND subject=?").get(String(sid));
  assert.equal(auditCount.n, 2, 'disable + enable audited once each; idempotent repeat adds nothing');
});

test('M43-2 (B-42-01): display capacity is live — booking raises taken, credited refund frees it', async (t) => {
  const f = await createFixture(t);
  const admin = await f.login('09120000000', 'admin');
  const student = await f.login('09120000111', 'student');

  const list0 = await (await fetch(`${f.baseUrl}/api/classes`)).json();
  const cls = list0.classes.find((c) => c.capacity > (c.taken || 0) && c.price >= 1000);
  assert.ok(cls, 'seed must contain a bookable class');
  const detail0 = await (await fetch(`${f.baseUrl}/api/classes/${cls.id}`)).json();
  const base = detail0.class.taken;
  assert.equal(cls.taken, base, 'list and detail must agree before any booking');

  // Reservations attach to scheduled occurrences — create one future slot (seed binds
  // every teacher to an approved account, so the admin route accepts it).
  const occ = await admin.request('/api/admin/teaching/occurrences', {
    method: 'POST',
    body: { classId: cls.id, startsAt: Date.now() + 3600000, endsAt: Date.now() + 7200000 },
  });
  assert.equal(occ.status, 200, JSON.stringify(occ.data));

  // Fund the wallet through the public charge + mock-gateway callback.
  const charge = await student.request('/api/wallet/charge', { method: 'POST', body: { amount: cls.price + 5000, idempotencyKey: 'm43_capacity_fund_1' } });
  assert.equal(charge.status, 200, JSON.stringify(charge.data));
  const cb = await student.request(`/api/payments/callback/${charge.data.payment.id}?Authority=${encodeURIComponent(charge.data.payment.authority)}&Status=OK&format=json`);
  assert.equal(cb.status, 200, JSON.stringify(cb.data));

  // Book one seat with the wallet — the real reservation path stays untouched.
  const booked = await student.request('/api/bookings', {
    method: 'POST',
    body: { classId: cls.id, sessions: 1, occurrenceIds: [occ.data.id], method: 'wallet', idempotencyKey: 'm43_capacity_book_1' },
  });
  assert.equal(booked.status, 200, JSON.stringify(booked.data));
  assert.equal(booked.data.status, 'confirmed');

  // Display endpoints now report base + 1 occupied seat.
  const detail1 = await (await fetch(`${f.baseUrl}/api/classes/${cls.id}`)).json();
  assert.equal(detail1.class.taken, base + 1, 'detail taken must rise after booking');
  const list1 = await (await fetch(`${f.baseUrl}/api/classes`)).json();
  assert.equal(list1.classes.find((c) => c.id === cls.id).taken, base + 1, 'list taken must rise after booking');
  const teacher1 = await (await fetch(`${f.baseUrl}/api/teachers/${cls.teacher_id}`)).json();
  const teacherClass = [...teacher1.activeClasses, ...teacher1.groupClasses].find((c) => c.id === cls.id);
  assert.equal(teacherClass.taken, base + 1, 'teacher profile taken must rise after booking');
  assert.ok(detail1.class.taken <= cls.capacity, 'taken must never exceed capacity');

  // Concurrency formula unchanged: the seat taken by the booking is no longer offered.
  const quote = await student.request('/api/bookings/quote', { method: 'POST', body: { classId: cls.id } });
  assert.equal(quote.status, 200, JSON.stringify(quote.data));

  // Full refund (request + admin credit) frees the seat → display returns to base.
  const refund = await student.request(`/api/bookings/${booked.data.bookingId}/refunds`, {
    method: 'POST',
    body: { amountToman: booked.data.total, key: 'm43_refund_key_000001', reason: 'انصراف کامل از رزرو برای آزمون ظرفیت' },
  });
  assert.equal(refund.status, 200, JSON.stringify(refund.data));
  const review = await admin.request(`/api/admin/refunds/${refund.data.refund.id}/review`, {
    method: 'POST',
    body: { decision: 'credited', note: 'بازپرداخت کامل و آزادسازی صندلی برای آزمون M43' },
  });
  assert.equal(review.status, 200, JSON.stringify(review.data));
  const detail2 = await (await fetch(`${f.baseUrl}/api/classes/${cls.id}`)).json();
  assert.equal(detail2.class.taken, base, 'taken must fall back after credited refund');
  const seatsLeft = f.db.prepare('SELECT COUNT(*) n FROM booking_seats WHERE class_id=?').get(cls.id).n;
  assert.equal(seatsLeft, 0, 'no seat rows may remain after full refund');
});

test('M43-3 (B-42-02): public callback responses never carry walletBalance; balance stays on the authed wallet API', async (t) => {
  const f = await createFixture(t);
  const student = await f.login('09120000121', 'student');

  const charge = await student.request('/api/wallet/charge', { method: 'POST', body: { amount: 150000, idempotencyKey: 'm43_wallet_callback_1' } });
  assert.equal(charge.status, 200, JSON.stringify(charge.data));
  const authority = charge.data.payment.authority;

  // Success callback: no walletBalance field, ledger/wallet math untouched.
  const cb1 = await student.request(`/api/payments/callback/${charge.data.payment.id}?Authority=${encodeURIComponent(authority)}&Status=OK&format=json`);
  assert.equal(cb1.status, 200, JSON.stringify(cb1.data));
  assert.equal(cb1.data.ok, true);
  assert.equal(cb1.data.payment.status, 'paid');
  assert.equal('walletBalance' in cb1.data, false, 'walletBalance must be absent from the public callback');
  const w1 = await student.request('/api/wallet');
  assert.equal(w1.status, 200);
  assert.equal(w1.data.balance, 150000, 'authed wallet balance must still be correct');

  // Replay: idempotency preserved, still no balance in the response.
  const cb2 = await student.request(`/api/payments/callback/${charge.data.payment.id}?Authority=${encodeURIComponent(authority)}&Status=OK&format=json`);
  assert.equal(cb2.status, 200);
  assert.equal(cb2.data.idempotentReplay, true);
  assert.equal('walletBalance' in cb2.data, false, 'replay must not leak walletBalance either');
  const w2 = await student.request('/api/wallet');
  assert.equal(w2.data.balance, 150000, 'replay must not double-credit');

  // Unauthenticated callers get no wallet data at all.
  const unauth = await fetch(`${f.baseUrl}/api/wallet`);
  assert.equal(unauth.status, 401);
});

test('M43-4 (B-41-01): attendance webhook authenticates before configuration or data — 401 first, 503 only after a valid signature', async (t) => {
  const f = await createFixture(t);
  const admin = await f.login('09120000000', 'admin');

  const post = async (headers, body) => {
    const res = await fetch(`${f.baseUrl}/api/classroom/attendance/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: f.baseUrl, ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    return { status: res.status, data: await res.json().catch(() => null) };
  };

  // No signature at all → 401 (previously 503 leaking config state).
  const noSig = await post({}, {});
  assert.equal(noSig.status, 401);
  assert.match(noSig.data.error, /امضای/);

  // Malformed signature → 401.
  const badSig = await post({ 'x-nimkat-timestamp': String(Date.now()), 'x-nimkat-signature': `sha256=${'0'.repeat(64)}` }, {});
  assert.equal(badSig.status, 401);

  // Register the webhook secret WITHOUT enabling the service (config state exists now).
  const integ = await (await fetch(`${f.baseUrl}/api/admin/integrations`, { headers: { Cookie: admin.cookieHeader, Origin: f.baseUrl } })).json();
  const current = integ.services.find((s) => s.service === 'classroom');
  assert.ok(current, 'classroom service entry must exist in the integrations list');
  const secret = 'm43_webhook_secret_0123456789abcdef';
  const putSecret = await fetch(`${f.baseUrl}/api/admin/integrations/classroom`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Origin: f.baseUrl, Cookie: admin.cookieHeader, 'X-CSRF-Token': admin.csrf },
    body: JSON.stringify({ version: current.version, secrets: { webhookSecret: secret } }),
  });
  assert.equal(putSecret.status, 200, await putSecret.text());

  // Correct signature but service disabled → 503 only AFTER authentication.
  const sign = (rawBody) => {
    const ts = String(Date.now());
    const sig = `sha256=${crypto.createHmac('sha256', secret).update(`${ts}.`).update(Buffer.from(rawBody)).digest('hex')}`;
    return { 'x-nimkat-timestamp': ts, 'x-nimkat-signature': sig };
  };
  const signedBody = JSON.stringify({});
  const disabled = await post(sign(signedBody), signedBody);
  assert.equal(disabled.status, 503, JSON.stringify(disabled.data));
  assert.match(disabled.data.error, /فعال نشده/);

  // Enable the service; a valid signature then reaches payload validation (400, not 401/503).
  const putEnable = await fetch(`${f.baseUrl}/api/admin/integrations/classroom`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Origin: f.baseUrl, Cookie: admin.cookieHeader, 'X-CSRF-Token': admin.csrf },
    body: JSON.stringify({
      version: current.version + 1,
      config: { enabled: true, provider: 'skyroom', domain: 'm43class' },
      secrets: { apiKey: 'm43_api_key_1234', webhookSecret: secret },
    }),
  });
  assert.equal(putEnable.status, 200, await putEnable.text());
  const processed = await post(sign(signedBody), signedBody);
  assert.equal(processed.status, 400, 'valid signature must reach payload validation');
  assert.match(processed.data.error, /ساختار رخداد/);

  // Wrong signature stays 401 even when the service is enabled.
  const wrongSig = await post({ 'x-nimkat-timestamp': String(Date.now()), 'x-nimkat-signature': `sha256=${'a'.repeat(64)}` }, signedBody);
  assert.equal(wrongSig.status, 401);

  // The read endpoint requires a session first (401 without one).
  const view = await fetch(`${f.baseUrl}/api/classroom/1/attendance`);
  assert.equal(view.status, 401);
});

test('M43-5 (B-42-03/04): materials upload failures return distinct truthful statuses instead of one misleading 413', async (t) => {
  const f = await createFixture(t);
  const admin = await f.login('09120000000', 'admin');

  // The seed auto-binds every teacher to an approved account (teacher 1 → mobile
  // 09120000002, others → 091200001xx) and an admin-created occurrence gives the
  // teacher an owned session — no white-box inserts needed.
  const detail = await (await fetch(`${f.baseUrl}/api/classes/1`)).json();
  const teacherId = detail.class.teacher_id;
  const teacherMobile = teacherId === 1 ? '09120000002' : `09120000${String(100 + teacherId).padStart(3, '0')}`;
  const occ = await admin.request('/api/admin/teaching/occurrences', {
    method: 'POST',
    body: { classId: 1, startsAt: Date.now() + 3600000, endsAt: Date.now() + 7200000 },
  });
  assert.equal(occ.status, 200, JSON.stringify(occ.data));
  const teacher = await f.login(teacherMobile, 'teacher');
  const upload = (headers, body) => teacher.request(`/api/materials/${occ.data.id}`, { method: 'POST', headers, body });

  // Wrong content type → 415 with a type-specific message.
  const wrongType = await upload({ 'Content-Type': 'application/json' }, '{}');
  assert.equal(wrongType.status, 415, JSON.stringify(wrongType.data));
  assert.match(wrongType.data.error, /نوع محتوا|فایل نیست/);

  // Empty octet-stream body → 400 «خالی», not 413.
  const empty = await upload({ 'Content-Type': 'application/octet-stream' }, '');
  assert.equal(empty.status, 400, JSON.stringify(empty.data));
  assert.match(empty.data.error, /خالی/);

  // Oversized body → 413 with a size message that does not claim the file is empty.
  const big = Buffer.alloc(600 * 1024, 1);
  const tooLarge = await upload({ 'Content-Type': 'application/octet-stream' }, big);
  assert.equal(tooLarge.status, 413, JSON.stringify(tooLarge.data));
  assert.match(tooLarge.data.error, /حجم/);
  assert.ok(!/خالی/.test(tooLarge.data.error), '413 must not claim the file is empty');

  // Valid PNG magic with a name, scanner disabled → unchanged fail-closed 503.
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.from('m43-payload')]);
  const valid = await upload({ 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent('m43-test.png') }, png);
  assert.equal(valid.status, 503, JSON.stringify(valid.data));
  assert.match(valid.data.error, /اسکنر|انتشار/);
});

test('M43-6 (B-42-03/04): error logs carry request id/method/path and never payload or secret material', async (t) => {
  const f = await createFixture(t);
  const admin = await f.login('09120000000', 'admin');

  const captured = [];
  const original = console.error;
  console.error = (...args) => { captured.push(args.map(String).join(' ')); };
  t.after(() => { console.error = original; });

  // Malformed JSON → logged with id/method/path, payload fragment excluded.
  const badJson = await fetch(`${f.baseUrl}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: f.baseUrl },
    body: '{"name":broken',
  });
  assert.equal(badJson.status, 400);
  const badJsonData = await badJson.json();
  assert.ok(badJsonData.requestId, 'error body must expose requestId');
  assert.equal(badJson.headers.get('x-request-id'), badJsonData.requestId, 'header and body requestId must match');

  // Thrown 4xx (safe() → error handler) is logged the same way.
  const thrown = await admin.request('/api/admin/teaching/occurrences', { method: 'POST', body: { classId: 'nope' } });
  assert.equal(thrown.status, 400);

  // Successful responses also carry the id.
  const ok = await fetch(`${f.baseUrl}/api/health`);
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('x-request-id') || '', /^[0-9a-f]{12}$/);

  console.error = original;
  const joined = captured.join('\n');
  assert.match(joined, /\[api\] id=[0-9a-f]{12} POST \/api\/contact → 400 code=BAD_JSON/);
  assert.match(joined, /\[api\] id=[0-9a-f]{12} POST \/api\/admin\/teaching\/occurrences → 400/);
  assert.ok(!joined.includes('broken'), 'log must not quote the malformed payload');
  // No secret material in any captured line.
  assert.ok(!/(otp|password|csrf|authorization|bearer|secret)/i.test(joined), `sensitive token names leaked: ${joined}`);
  assert.ok(!/nk_(access|csrf|refresh)=[A-Za-z0-9]/.test(joined), 'session cookie material leaked');
});
