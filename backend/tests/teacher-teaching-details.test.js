const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/* الحاقیهٔ پروفایل استاد (سند ۲۰ آبان ۱۴۰۵ + الحاقیهٔ جدید):
   پنج فیلد «اطلاعات تکمیلی تدریس» در پنل استاد ← پروفایل با متن‌های راهنما (Placeholder).
   الزامات تست‌شده: متن راهنما هرگز مقدار ذخیره نمی‌شود؛ ذخیره/بازیابی هر پنج فیلد؛
   حفظ اطلاعات قبلی استاد (پیش‌بارگذاری از پروندهٔ تأییدشده)؛ مجوزها؛ اعتبارسنجی. */

const EXPECTED_PLACEHOLDERS = {
  equipment: 'مثال: قلم نوری (وسایل دیجیتال)، تخته وایت‌برد فیزیکی، رایانه، تلفن هوشمند، نرم‌افزارهای تعاملی مورد استفاده و...',
  connection: 'مثال: اینترنت پرسرعت فیبر نوری/TD-LTE پایدار، اتاق کار کاملاً آرام و بدون سر و صدا، مجهز به نورپردازی و دوربین مناسب برای تدریس آنلاین و...',
  teachingApproach: 'مثال: روش تعاملی و پرسش‌وپاسخ محور؛ استفاده از مثال‌های کاربردی روزمره، تشویق دانش‌آموز به مشارکت فعال و حل تمرین در حین کلاس و...',
  assessmentApproach: 'مثال: کوئیزهای کوتاه‌مدت انتهای هر جلسه، ارسال تکالیف هفتگی با بازخورد صوتی/متنی دقیق، و برگزاری آزمون پیشرفت ماهانه و ...',
  qualifications: 'مثال: دارای مدرک کارشناسی ارشد آموزش ابتدایی، ۵ سال سابقه تدریس رسمی در مدارس برتر، گواهینامه‌های تخصصی روش‌تدریس نوین، گواهینامه کاربرد هوش مصنوعی در تدریس، پژوهشگر و مؤلف و ...',
};

async function createFullServerFixture(t) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-teach-details-test-'));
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

  async function loginAs(mobile = '09120000002', role = 'teacher') {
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
    const cookie = setCookies.map((raw) => String(raw || '').split(';')[0]).filter((p) => p).join('; ');
    const csrf = /nk_csrf=([^;]+)/.exec(cookie)?.[1] ? decodeURIComponent(/nk_csrf=([^;]+)/.exec(cookie)[1]) : '';
    return { cookie, csrf, mobile };
  }

  function detailsRequest(method, body, session, csrf) {
    return fetch(`${baseUrl}/api/teacher/teaching-details`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: baseUrl,
        ...(session ? { Cookie: session.cookie } : {}),
        ...(session && method !== 'GET' ? { 'x-csrf-token': csrf || session.csrf } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  return { baseUrl, tmpDir, loginAs, detailsRequest };
}

function seedSubmissionFixture(tmpDir, submissionKey) {
  /* پروندهٔ تأییدشدهٔ append-only را با همان مکانیزم رمزنگاری سرور می‌سازیم
     (کلید از NIMKAT_DATA_DIR/settings.key — همان که سرور فیکسچر استفاده می‌کند). */
  const Database = require('better-sqlite3');
  const { settingsStore } = require('../src/modules/settings/store');
  const db2 = new Database(path.join(tmpDir, 'nimkat.db'));
  const store = settingsStore(db2);
  const profile = {
    fullName: 'سارا محمدی', displayName: 'سارا', province: 'تهران', city: 'تهران',
    degree: 'کارشناسی', university: 'دانشگاه تهران', educationField: 'فیزیک',
    subject: 'فیزیک', grades: 'دبیرستان', languages: 'فارسی',
    experienceYears: 5, bio: 'معرفی و سوابق تدریس معلم نمونه فیزیک',
    modes: ['online'], classKinds: ['private'], timezone: 'Asia/Tehran',
    availability: 'شنبه تا چهارشنبه ساعت ۹ تا ۱۲',
    equipment: 'تخته وایت‌برد و رایانه — مقدار قدیمی از پرونده',
    connection: 'اینترنت پایدار — مقدار قدیمی از پرونده',
    videoUrl: 'https://aparat.com/v/abcd1234',
    teachingApproach: 'روش تعاملی — مقدار قدیمی از پرونده',
    assessmentApproach: 'کوئیز پایان جلسه — مقدار قدیمی از پرونده',
    qualifications: 'کارشناسی فیزیک — مقدار قدیمی از پرونده',
  };
  const enc = store.seal(profile, `teacher-submission:2:${submissionKey}`);
  const ts = Date.now();
  db2.prepare(`INSERT INTO teacher_agreement_versions(version,title,clauses,published,actor_id,created_at) VALUES(1,'توافق‌نامه همکاری استاد (تست)',?,1,10,?)`)
    .run(JSON.stringify(Array(7).fill('بند آزمایشی توافق‌نامه همکاری استاد برای تست ذخیره‌سازی.')), ts);
  const sid = db2.prepare(`INSERT INTO teacher_application_submissions(user_id,draft_version,agreement_version,body_enc,checksum,accepted_at,submission_key) VALUES(2,1,1,?,?,?,?)`)
    .run(enc, 'chk-' + submissionKey, ts, submissionKey);
  db2.prepare(`INSERT INTO teacher_accounts(user_id,teacher_id,bio,subject,created_at,submission_id,status) VALUES(2,1,'معرفی و سوابق تدریس معلم نمونه فیزیک','فیزیک',?,?,'approved')
    ON CONFLICT(user_id) DO UPDATE SET submission_id=excluded.submission_id,status='approved'`)
    .run(ts, Number(sid.lastInsertRowid));
  db2.close();
}

test('teaching-details: placeholders are UI metadata only and never stored', async (t) => {
  const fx = await createFullServerFixture(t);
  const teacher = await fx.loginAs('09120000002', 'teacher');

  // 1) GET on a fresh teacher: exact addendum placeholder texts, no values, no server-injected content
  const r1 = await fx.detailsRequest('GET', undefined, teacher);
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.equal(d1.source, 'empty');
  assert.equal(d1.fields.length, 5);
  for (const f of d1.fields) {
    assert.equal(f.placeholder, EXPECTED_PLACEHOLDERS[f.key], `placeholder of ${f.key} must match the addendum verbatim`);
    assert.equal(d1.details[f.key], '', 'no server-injected default value (placeholder is not a value)');
  }

  // 2) PUT with explicit empty object: stores empty strings — never the placeholder texts
  const r2 = await fx.detailsRequest('PUT', { details: {} }, teacher);
  assert.equal(r2.status, 200);
  const d2 = await r2.json();
  for (const key of Object.keys(EXPECTED_PLACEHOLDERS)) assert.equal(d2.details[key], '');
  for (const key of Object.keys(EXPECTED_PLACEHOLDERS)) assert.ok(!d2.details[key].includes('مثال:'), 'placeholder text must never be stored');
});

test('teaching-details: save/load round-trip for all five fields + full-replace semantics', async (t) => {
  const fx = await createFullServerFixture(t);
  const teacher = await fx.loginAs('09120000002', 'teacher');

  const values = {
    equipment: 'قلم نوری، وایت‌برد فیزیکی و رایانه',
    connection: 'فیبر نوری پایدار، اتاق آرام با نورپردازی',
    teachingApproach: 'پرسش‌وپاسخ محور با مثال‌های کاربردی روزمره',
    assessmentApproach: 'کوئیز پایان جلسه + تکالیف هفتگی با بازخورد',
    qualifications: 'کارشناسی ارشد آموزش فیزیک، ۵ سال سابقه تدریس',
  };
  const r1 = await fx.detailsRequest('PUT', { details: values }, teacher);
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  for (const key of Object.keys(values)) assert.equal(d1.details[key], values[key]);

  const r2 = await fx.detailsRequest('GET', undefined, teacher);
  const d2 = await r2.json();
  assert.equal(d2.source, 'details');
  assert.ok(d2.updatedAt > 0);
  for (const key of Object.keys(values)) assert.equal(d2.details[key], values[key], 'load returns saved value');

  // full-replace: a PUT that omits fields clears them (UI always sends all five)
  const r3 = await fx.detailsRequest('PUT', { details: { equipment: values.equipment } }, teacher);
  assert.equal(r3.status, 200);
  const d3 = await r3.json();
  assert.equal(d3.details.equipment, values.equipment);
  assert.equal(d3.details.connection, '');
  assert.equal(d3.details.qualifications, '');
});

test('teaching-details: validation and authorization', async (t) => {
  const fx = await createFullServerFixture(t);
  const teacher = await fx.loginAs('09120000002', 'teacher');

  // unknown field rejected
  const r1 = await fx.detailsRequest('PUT', { details: { equipment: 'x', hackerField: 'y' } }, teacher);
  assert.equal(r1.status, 400);

  // overlong field rejected (equipment limit = 2000)
  const r2 = await fx.detailsRequest('PUT', { details: { equipment: 'ا'.repeat(2001) } }, teacher);
  assert.equal(r2.status, 400);

  // non-JSON body rejected
  const r3 = await fx.detailsRequest('PUT', 'not-an-object', teacher);
  assert.equal(r3.status, 400);

  // admin/student may not use the teacher endpoint
  const admin = await fx.loginAs('09120000000', 'admin');
  const r4 = await fx.detailsRequest('GET', undefined, admin);
  assert.equal(r4.status, 403);
  const student = await fx.loginAs('09120000001', 'student');
  const r5 = await fx.detailsRequest('PUT', { details: { equipment: 'x' } }, student);
  assert.equal(r5.status, 403);

  // unauthenticated request
  const r6 = await fx.detailsRequest('GET', undefined, null);
  assert.equal(r6.status, 401);
});

test('teaching-details: existing approved submission values are preserved as prefill', async (t) => {
  const fx = await createFullServerFixture(t);
  const teacher = await fx.loginAs('09120000002', 'teacher');
  seedSubmissionFixture(fx.tmpDir, 'seedprefillkey000000000000001');

  const r1 = await fx.detailsRequest('GET', undefined, teacher);
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.equal(d1.source, 'submission');
  assert.equal(d1.details.equipment, 'تخته وایت‌برد و رایانه — مقدار قدیمی از پرونده');
  assert.equal(d1.details.connection, 'اینترنت پایدار — مقدار قدیمی از پرونده');
  assert.equal(d1.details.teachingApproach, 'روش تعاملی — مقدار قدیمی از پرونده');
  assert.equal(d1.details.assessmentApproach, 'کوئیز پایان جلسه — مقدار قدیمی از پرونده');
  assert.equal(d1.details.qualifications, 'کارشناسی فیزیک — مقدار قدیمی از پرونده');

  // teacher (approved & locked record) can still update the five details — and old data is replaced only by an explicit save
  const r2 = await fx.detailsRequest('PUT', { details: { equipment: 'قلم نوری جدید', connection: d1.details.connection, teachingApproach: d1.details.teachingApproach, assessmentApproach: d1.details.assessmentApproach, qualifications: d1.details.qualifications } }, teacher);
  assert.equal(r2.status, 200);
  const d2 = await r2.json();
  assert.equal(d2.details.equipment, 'قلم نوری جدید');
  assert.equal(d2.details.connection, 'اینترنت پایدار — مقدار قدیمی از پرونده', 'untyped fields keep their prefill');
});
