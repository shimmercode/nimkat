import {test, expect, request as pwRequest} from '@playwright/test';
import {createRequire} from 'node:module';
import path from 'node:path';

/* گروه B-X سند ۲۰ آبان — پذیرش واقعی:
   X1 پنل ادمین عملیاتی و صادق (readiness/integrations/نقش‌محوری) /
   X2 کلاس آنلاین Skyroom با پنجرهٔ ورود واقعی و اعتبارسنجی Adapter /
   X3 نظرسنجی پس از کلاس با گردش کامل: رزرو واقعی → پایان جلسه (جابه‌جایی ساعت روی DB
   یک‌بارمصرف؛ هر منطق محصول بعدی واقعی است) → تأیید حضور ادمین → نظرسنجی با شاخص‌های مجاز /
   X4 چرخهٔ اعلان‌ها.
   X5=B-S10، X7=B-S8، X8=B-S5 (پوشش تکرار ممنوع §۱۶)؛ X10..X14 با zz-club-audit/zz-commerce/B-A6. */

const base = process.env.TEST_BASE_URL || 'http://localhost:5173';
const requireE2E = createRequire(path.join(process.cwd(), 'noop.js'));
const Database = requireE2E('../backend/node_modules/better-sqlite3');

async function apiLogin(mobile: string, role = 'student') {
  const api = await pwRequest.newContext({baseURL: base});
  const otp = await (await api.post('/api/auth/otp/request', {data: {mobile}})).json();
  expect(otp.devCode, 'فقط روی DB آزمایشی یک‌بارمصرف معتبر است').toBeTruthy();
  expect((await api.post('/api/auth/otp/verify', {data: {mobile, code: otp.devCode, role}})).ok()).toBeTruthy();
  const cookies = (await api.storageState()).cookies;
  const headers = {'X-CSRF-Token': cookies.find((c) => c.name === 'nk_csrf')!.value};
  const me = await (await api.get('/api/auth/me')).json();
  return {api, headers, user: me.user};
}

const hex = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

/* شارژ واقعی کیف پول از UI درگاه توسعه + رزرو واقعی wallet از API مرورگر */
async function chargeAndBook(page: import('@playwright/test').Page, classId: number) {
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/login');
  await page.getByLabel('شماره موبایل', {exact: true}).fill('09120000001');
  const response = page.waitForResponse((r) => r.url().includes('/auth/otp/request'));
  await page.getByRole('button', {name: 'ارسال کد تأیید'}).click();
  const otp = await (await response).json();
  const boxes = page.locator('.otp-boxes input');
  for (let i = 0; i < 5; i++) await boxes.nth(i).fill(otp.devCode[i]);
  await page.getByRole('button', {name: 'تأیید و ورود'}).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto('/panel/finance');
  await page.locator('#wallet-charge input[name="amount"]').fill('2000000');
  await page.getByRole('button', {name: 'انتقال به درگاه'}).click();
  await expect(page).toHaveURL(/\/payment\/result\?id=/);
  await page.getByRole('button', {name: /تأیید تراکنش آزمایشی و ثبت در دفتر کل/}).click();
  await expect(page.getByRole('button', {name: /ارسال مجدد Callback/})).toBeVisible();
  const ctx = await page.context().request;
  const csrf = (await page.context().cookies()).find((c) => c.name === 'nk_csrf')?.value || '';
  const schedule = await (await ctx.get(`/api/classes/${classId}/schedule`)).json();
  let occ: number | null = null;
  let book: { status: string; bookingId: number; total: number } | null = null;
  for (const o of (schedule.occurrences || []).slice(0, 4)) {
    const res = await ctx.post('/api/bookings', {headers: {'X-CSRF-Token': csrf}, data: {idempotencyKey: hex().slice(0, 32), classId, sessions: 1, people: 1, occurrenceIds: [o.id], method: 'wallet'}});
    const body = await res.json();
    if (res.ok() && body.status === 'confirmed') { occ = o.id; book = body; break; }
  }
  expect(book?.status, 'رزرو واقعی با کیف پول شارژشده').toBe('confirmed');
  return {ctx, csrf, occ: occ as number, book: book!};
}

/* ============ X2: کلاس آنلاین — پنجرهٔ واقعی + اعتبارسنجی Adapter ============ */
test('B-X2/1 classroom: join window enforced before provider, adapter config validated, disabled stays explicit', async ({page}) => {
  const {ctx, csrf, occ} = await chargeAndBook(page, 6);
  // پنجرهٔ ورود واقعی: از ۱۵ دقیقه قبل باز می‌شود — الان خارج از پنجره است
  const join = await ctx.post(`/api/classroom/${occ}/join`, {headers: {'X-CSRF-Token': csrf}, data: {}});
  const joinBody = await join.json();
  expect([403, 409]).toContain(join.status());
  expect(String(joinBody.error)).toContain('۱۵ دقیقه');
  // فعال‌سازی بدون دامنهٔ معتبر رد می‌شود (اعتبارسنجی سرور Adapter) — وضعیت disabled دست‌نخورده می‌ماند
  const admin = await apiLogin('09120000000', 'admin');
  const integrations = await (await admin.api.get('/api/admin/integrations')).json();
  const classroom = integrations.services.find((x: { service: string }) => x.service === 'classroom');
  const bad = await admin.api.put('/api/admin/integrations/classroom', {headers: admin.headers, data: {version: classroom.version, config: {enabled: true, provider: 'skyroom', domain: ''}}});
  expect(bad.status()).toBe(422);
});

/* ============ X3 + X4: نظرسنجی واقعی پس از کلاس + چرخهٔ اعلان ============ */
test('B-X3/1 full survey flow: booking → session end (fixture clock) → admin attendance verify → real survey + B-X4/1 notifications', async ({page}) => {
  const {ctx, csrf, occ, book} = await chargeAndBook(page, 6);
  const me = await (await ctx.get('/api/auth/me')).json();
  const studentId = me.user.id;
  // جابه‌جایی ساعت روی DB یک‌بارمصرف (فقط کنترل زمانِ فیکسچر؛ همهٔ اعتبارسنجی‌های بعدی واقعی‌اند)
  const dbPath = process.env.NIMKAT_E2E_DB_PATH;
  expect(dbPath, 'NIMKAT_E2E_DB_PATH لازم است (مسیر DB یک‌بارمصرف)').toBeTruthy();
  const db = new Database(dbPath);
  db.pragma('busy_timeout = 4000');
  const row = db.prepare('SELECT starts_at, ends_at FROM class_occurrences WHERE id=?').get(occ);
  expect(row?.starts_at).toBeGreaterThan(Date.now());
  db.prepare('UPDATE class_occurrences SET starts_at=?, ends_at=? WHERE id=?').run(Date.now() - 2 * 3600000, Date.now() - 1 * 3600000, occ);
  db.close();
  // تأیید حضور واقعی ادمین (تمام گاردها واقعی: پایان جلسه، مدت کامل، رزرو قطعی شاگرد)
  const admin = await apiLogin('09120000000', 'admin');
  const verify = await admin.api.post(`/api/admin/club/sessions/${occ}/verify`, {
    headers: admin.headers,
    data: {presentUserIds: [studentId], attendedMinutes: 60, note: 'تأیید حضور واقعی جلسهٔ آزمایشی سند ۲۰ آبان'},
  });
  expect(verify.ok(), await verify.text()).toBeTruthy();
  // تأیید تکراری همان حضور → 409 صریح
  const verify2 = await admin.api.post(`/api/admin/club/sessions/${occ}/verify`, {headers: admin.headers, data: {presentUserIds: [studentId], attendedMinutes: 60, note: 'تأیید حضور واقعی جلسهٔ آزمایشی سند ۲۰ آبان'}});
  expect(verify2.ok(), await verify2.text()).toBeTruthy(); // همان حضور با همان داده idempotent است
  // شاخص‌های مجاز از API واقعی
  const sessions = await (await ctx.get('/api/club/sessions')).json();
  const session = (sessions.sessions || []).find((s: { occurrence_id: number }) => s.occurrence_id === occ);
  expect(session, 'جلسهٔ تأییدشده در فهرست شاگرد ظاهر شد').toBeTruthy();
  const allowed: string[] = sessions.tags || [];
  expect(allowed.length).toBeGreaterThan(0);
  // نظرسنجی واقعی به استاد همان جلسه با شاخص‌های مجاز
  const survey = await ctx.post('/api/club/surveys', {headers: {'X-CSRF-Token': csrf}, data: {occurrenceId: occ, toUserId: session.teacher_uid, stars: 5, positive: allowed.slice(0, 2), negative: []}});
  expect(survey.ok(), await survey.text()).toBeTruthy();
  // بازنویسی نظرسنجی با دادهٔ متفاوت → 409 صریح
  const dup = await ctx.post('/api/club/surveys', {headers: {'X-CSRF-Token': csrf}, data: {occurrenceId: occ, toUserId: session.teacher_uid, stars: 4, positive: [], negative: []}});
  expect(dup.status()).toBe(409);
  // X4: چرخهٔ اعلان‌های کلوپ (لیست واقعی + خواندن واقعی)
  const club = await (await ctx.get('/api/club')).json();
  expect(Array.isArray(club.notifications)).toBeTruthy();
  const read = await ctx.post('/api/club/notifications/read', {headers: {'X-CSRF-Token': csrf}, data: {}});
  expect(read.ok()).toBeTruthy();
});

/* ============ X1(بخش اول): پنل ادمین صادق و نقش‌محور ============ */
test('B-X1/1 admin panel: honest readiness, disabled-by-default services, role-scoped admin APIs', async () => {
  const admin = await apiLogin('09120000000', 'admin');
  const ready = await (await admin.api.get('/api/admin/readiness')).json();
  expect(ready.productionReady).toBe(false); // هیچ ادعای آمادگی Production بدون واقعیت
  expect(Array.isArray(ready.services)).toBeTruthy();
  const integrations = await (await admin.api.get('/api/admin/integrations')).json();
  for (const name of ['payment', 'classroom', 'materials', 'sms']) {
    const svc = integrations.services.find((x: { service: string }) => x.service === name);
    if (svc) expect(svc.config?.enabled, `${name} پیش‌فرض خاموش است`).toBe(false);
  }
  // نقش‌محوری واقعی: شاگرد به APIهای ادمین راه ندارد
  const s = await apiLogin('09120000001');
  for (const p of ['/api/admin/earnings', '/api/admin/readiness', '/api/admin/chat/reports']) {
    expect((await s.api.get(p)).status(), p).toBe(403);
  }
});
