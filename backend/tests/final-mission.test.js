const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/* مأموریت نهایی — بند ۲ (جست‌وجو فقط استاد) و بند ۵ (کد رزرو یکتا و پیگیری).
   روی سرور کامل واقعی (DB یک‌بارمصرف) اجرا می‌شود. */

async function createServerFixture(t) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-final-mission-'));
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

  async function loginAs(mobile, role = 'student') {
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
    const cookieHeader = Object.entries(cookieMap).map(([k, v]) => `${k}=${v}`).join('; ');
    const csrf = cookieMap.nk_csrf ? decodeURIComponent(cookieMap.nk_csrf) : '';
    return {
      cookieHeader, csrf,
      request: async (apiPath, options = {}) => {
        const method = options.method || (options.body ? 'POST' : 'GET');
        const headers = { Cookie: cookieHeader, Origin: baseUrl, ...(method !== 'GET' ? { 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) };
        const res = await fetch(`${baseUrl}${apiPath}`, { method, headers, redirect: 'manual', body: options.body ? JSON.stringify(options.body) : undefined });
        let data = null; try { data = await res.json(); } catch {}
        return { status: res.status, data };
      },
    };
  }

  return { baseUrl, db, loginAs };
}

test('جست‌وجوی اصلی فقط استاد را نتیجه می‌دهد؛ درس فقط فیلتر است و کلاس نتیجهٔ مستقل نیست', async (t) => {
  const { loginAs } = await createServerFixture(t);
  const s = await loginAs('09127771001');

  const empty = await s.request('/api/search/suggestions?q=');
  assert.equal(empty.status, 200);
  assert.ok(!('classes' in empty.data), 'کلاس‌ها نباید نتیجهٔ مستقل باشند');
  assert.ok(empty.data.teachers.length > 0, 'پیشنهاد اولیه = استادهای برتر');
  assert.ok(empty.data.teachers.every((t2) => typeof t2.classCount === 'number' && t2.href.startsWith('/teachers/')));

  const q = await s.request(`/api/search/suggestions?q=${encodeURIComponent('فیزیک')}`);
  assert.equal(q.status, 200);
  assert.ok(!('classes' in q.data));
  assert.ok(q.data.teachers.length > 0);
  // تطبیق نام/تخصص: همهٔ نتایج استادند و به پروفایل استاد می‌روند
  for (const t2 of q.data.teachers) {
    assert.ok(t2.name && t2.href.startsWith('/teachers/'));
    assert.ok(typeof t2.rating === 'number');
  }
  // درس «فیزیک» فقط به‌عنوان فیلتر (subjects) بازمی‌گردد
  assert.ok(q.data.subjects.some((x) => x.subject.includes('فیزیک') || x.href.includes('subject=')));
});

test('کد رزرو یکتا NK-XXXXXXXX: تولید، نمایش در mine، پیگیری با کد و گاردهای دسترسی', async (t) => {
  const { loginAs } = await createServerFixture(t);
  const student = await loginAs('09127771002');
  const stranger = await loginAs('09127771003');
  const teacher = await loginAs('09120000002', 'teacher');

  // شارژ کیف واقعی
  const topup = await student.request('/api/wallet/charge', { body: { amount: 5000000, idempotencyKey: 'final-mission-fund-1' } });
  assert.equal(topup.status, 200);
  const cb = await student.request(`/api/payments/callback/${topup.data.payment.id}?Authority=${encodeURIComponent(topup.data.payment.authority)}&Status=OK&format=json`);
  assert.ok(cb.status === 200 || cb.status === 302);

  const sched = await student.request('/api/classes/1/schedule');
  assert.ok(sched.data.occurrences.length > 0);
  const occId = sched.data.occurrences[0].id;

  const b1 = await student.request('/api/bookings', {
    method: 'POST',
    body: { classId: 1, sessions: 1, people: 1, occurrenceIds: [occId], method: 'wallet', idempotencyKey: 'final-mission-booking-1' },
  });
  assert.equal(b1.status, 200);
  assert.equal(b1.data.status, 'confirmed');
  assert.match(b1.data.code, /^NK-[A-HJ-Z2-9]{8}$/, 'کد رزرو باید NK+۸ نویسهٔ بدون گنگ باشد');

  // idempotent replay → همان کد
  const replay = await student.request('/api/bookings', {
    method: 'POST',
    body: { classId: 1, sessions: 1, people: 1, occurrenceIds: [occId], method: 'wallet', idempotencyKey: 'final-mission-booking-1' },
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.data.code, b1.data.code, 'پخش مجدد idempotent همان کد را می‌دهد');

  // رزرو دوم → کد متفاوت (یکتایی)
  const occ2 = sched.data.occurrences[1].id;
  const b2 = await student.request('/api/bookings', {
    method: 'POST',
    body: { classId: 1, sessions: 1, people: 1, occurrenceIds: [occ2], method: 'wallet', idempotencyKey: 'final-mission-booking-2' },
  });
  assert.equal(b2.status, 200);
  assert.notEqual(b2.data.code, b1.data.code);

  // نمایش در فهرست رزروهای من
  const mine = await student.request('/api/bookings/mine');
  assert.equal(mine.status, 200);
  const mineCodes = mine.data.bookings.map((x) => x.code).filter(Boolean);
  assert.ok(mineCodes.includes(b1.data.code));

  // پیگیری با کد — خریدار مجاز؛ خروجی حداقلی بدون دادهٔ خصوصی
  const track = await student.request(`/api/bookings/track/${b1.data.code}`);
  assert.equal(track.status, 200);
  assert.equal(track.data.code, b1.data.code);
  assert.equal(track.data.classId, 1);
  assert.ok(track.data.classTitle);
  assert.ok(track.data.firstOccurrenceAt);
  assert.ok(!JSON.stringify(track.data).match(/0912|@/), 'بدون موبایل/ایمیل');

  // استادِ همان کلاس مجاز است؛ غریبه ۴۰۳؛ قالب بد ۴۰۰؛ ناشناس ۴۰۴
  const trackTeacher = await teacher.request(`/api/bookings/track/${b1.data.code}`);
  assert.equal(trackTeacher.status, 200);
  const trackStranger = await stranger.request(`/api/bookings/track/${b1.data.code}`);
  assert.equal(trackStranger.status, 403);
  const track404 = await stranger.request('/api/bookings/track/NK-ZZZZZZZZ');
  assert.equal(track404.status, 404);
  const trackBad = await stranger.request('/api/bookings/track/BADCODE');
  assert.equal(trackBad.status, 400);
});
