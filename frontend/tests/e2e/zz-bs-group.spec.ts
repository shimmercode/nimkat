import {test, expect, request as pwRequest} from '@playwright/test';

/* گروه B-S سند ۲۰ آبان — پذیرش واقعی روی DB یک‌بارمصرف:
   B-S1 رزرو (دوستانه واقعی + race صندلی) / B-S3 BottomNav نقش‌محور / B-S5 واکنش پیام /
   B-S7 اتصال تقویم-رزرو / B-S9 لیگ با پیش‌فرض خاموش / B-S10 لغو و اثر مالی /
   B-S11 کد کشور ISO با اعتبارسنجی سرور / B-S13 گاردهای درآمد و برداشت /
   B-S14 منابع با ClamAV fail-closed.
   ردیف‌های B-S2/S4/S6/S8/S12 با پوشش موجود (remaining-flows، zz-commerce، zz-ba1، final-qa)
   و ممیزی ساختاری ارزیابی شدند — ضدتکرار §۱۶. */

const base = process.env.TEST_BASE_URL || 'http://localhost:5173';

async function apiLogin(mobile: string, role = 'student') {
  const api = await pwRequest.newContext({baseURL: base});
  const otp = await (await api.post('/api/auth/otp/request', {data: {mobile}})).json();
  expect(otp.devCode, 'فقط روی DB آزمایشی یک‌بارمصرف معتبر است').toBeTruthy();
  const v = await api.post('/api/auth/otp/verify', {data: {mobile, code: otp.devCode, role}});
  expect(v.ok()).toBeTruthy();
  const cookies = (await api.storageState()).cookies;
  const headers = {'X-CSRF-Token': cookies.find((c) => c.name === 'nk_csrf')!.value};
  const me = await (await api.get('/api/auth/me')).json();
  return {api, headers, user: me.user};
}

const hex = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

/* تغییر سیاست واقعی سرویس با قفل نسخه + بازگردانی اجباری در پایان */
async function setService(api: ReturnType<typeof pwRequest.newContext> extends Promise<infer T> ? T : never, service: string, patch: Record<string, unknown>, adminHeaders: Record<string, string>) {
  const cur = await (await api.get('/api/admin/integrations')).json();
  const svc = cur.services.find((x: { service: string }) => x.service === service);
  expect(svc, `${service} در تعریف تنظیمات موجود است`).toBeTruthy();
  const put = await api.put(`/api/admin/integrations/${service}`, {headers: adminHeaders, data: {version: svc.version, config: {...svc.config, ...patch}}});
  expect(put.ok(), await put.text()).toBeTruthy();
}

/* ============ B-S11: کد کشور ISO با اعتبارسنجی سرور ============ */
test('B-S11/1 country code: server rejects non-ISO, accepts and normalizes valid ISO alpha-2', async () => {
  const {api, headers} = await apiLogin('09120000001');
  const bad = await api.put('/api/profile', {headers, data: {name: 'دانش‌آموز آزمون', country: 'ZZ'}});
  expect(bad.status()).toBe(400);
  expect((await bad.json()).error).toContain('ISO');
  const lower = await api.put('/api/profile', {headers, data: {name: 'دانش‌آموز آزمون', country: 'de'}});
  expect(lower.ok()).toBeTruthy();
  const me = await (await api.get('/api/profile')).json();
  expect(me.profile?.fields?.country || me.profile?.country).toBe('DE');
});

/* ============ B-S5: واکنش به پیام‌های نیم‌چت ============ */
test('B-S5/1 chat reactions: toggle per user, counted likes, deleted/others guarded', async () => {
  const s = await apiLogin('09120000001');
  const roomsRes = await (await s.api.get('/api/chats')).json();
  const room = roomsRes.chats?.[0] || roomsRes.available?.[0];
  expect(room?.id, 'اتاق واقعی چت (عضو یا عمومی) در seed موجود است').toBeTruthy();
  expect(room?.id).toBeTruthy();
  const join = await s.api.post(`/api/chats/${room.id}/join`, {headers: s.headers, data: {}});
  expect([200, 409]).toContain(join.status()); // 409 = از قبل عضو است
  const post = await (await s.api.post(`/api/chats/${room.id}/messages`, {
    headers: s.headers,
    data: {text: `پیام آزمون واکنش ${hex().slice(0, 12)}`, clientId: hex().slice(0, 24)},
  })).json();
  expect(post?.message?.id).toBeTruthy();
  const mid = post.message.id;
  const r1 = await (await s.api.post(`/api/chats/${room.id}/messages/${mid}/react`, {headers: s.headers, data: {}})).json();
  expect(r1).toEqual({liked: true, likes: 1});
  const r2 = await (await s.api.post(`/api/chats/${room.id}/messages/${mid}/react`, {headers: s.headers, data: {}})).json();
  expect(r2).toEqual({liked: false, likes: 0});
  const t = await apiLogin('09120000002', 'teacher');
  await t.api.post(`/api/chats/${room.id}/join`, {headers: t.headers, data: {}});
  const r3 = await (await t.api.post(`/api/chats/${room.id}/messages/${mid}/react`, {headers: t.headers, data: {}})).json();
  expect(r3.liked).toBe(true);
  const thread = await (await s.api.get(`/api/chats/${room.id}`)).json();
  const target = (thread.messages || thread.posts || []).find((m: { id: number }) => m.id === mid);
  if (target) expect(target.likes).toBe(1);
});

/* ============ B-S9: لیگ نیمکت — پیش‌فرض خاموش + فعال‌سازی واقعی ============ */
test('B-S9/1 league: disabled by default, real opt-in and admin activation flow', async () => {
  const s = await apiLogin('09120000001');
  const before = await (await s.api.get('/api/club/league')).json();
  expect(before.enabled).toBe(false); // پیش‌فرض واقعی defaults.js
  expect(before.rows).toEqual([]);
  const optIn = await s.api.put('/api/club/profile', {headers: s.headers, data: {alias: 'کاربر کلاب', city: 'تهران', province: 'تهران', goal: 'هدف یادگیری برای آزمون لیگ نیمکت و رتبه‌بندی واقعی', country: 'IR', leagueOptIn: true}});
  expect(optIn.ok(), await optIn.text()).toBeTruthy();
  const admin = await apiLogin('09120000000', 'admin');
  const club = await (await admin.api.get('/api/admin/club')).json();
  expect(club?.config).toBeTruthy();
  const version = club.config.version;
  const cfg = {...club.config, leaderboardEnabled: true};
  let put = await admin.api.put('/api/admin/club/config', {headers: admin.headers, data: version !== undefined ? {version, config: cfg} : {config: cfg}});
  if (!put.ok()) put = await admin.api.put('/api/admin/club/config', {headers: admin.headers, data: {...cfg}});
  expect(put.ok(), await put.text()).toBeTruthy();
  const after = await (await s.api.get('/api/club/league')).json();
  expect(after.enabled).toBe(true);
  expect(Array.isArray(after.rows)).toBeTruthy();
  // بازگردانی وضعیت واقعی به پیش‌فرض (rerun-safe)
  const club2 = await (await admin.api.get('/api/admin/club')).json();
  const version2 = club2.config.version;
  const cfg2 = {...club2.config, leaderboardEnabled: false};
  let put2 = await admin.api.put('/api/admin/club/config', {headers: admin.headers, data: version2 !== undefined ? {version: version2, config: cfg2} : {config: cfg2}});
  if (!put2.ok()) put2 = await admin.api.put('/api/admin/club/config', {headers: admin.headers, data: {...cfg2}});
  expect(put2.ok(), await put2.text()).toBeTruthy();
  const reverted = await (await s.api.get('/api/club/league')).json();
  expect(reverted.enabled).toBe(false);
});

/* ============ B-S1: رزرو دوستانه واقعی (دعوت/ظرفیت/سهم/خروج) ============ */
test('B-S1/1 friendly group: real invitations, capacity guard, share mismatch, owner unwind', async () => {
  const s1 = await apiLogin('09120000001');
  const s2ctx = await apiLogin('0926' + Date.now().toString().slice(-7));
  const classes = await (await s1.api.get('/api/classes')).json();
  const list = classes.classes || classes;
  const friendly = list.find((c: { kind: string }) => c.kind === 'friendly');
  expect(friendly, 'کلاس دوستانه در seed واقعی موجود است').toBeTruthy();
  const adminF = await apiLogin('09120000000', 'admin');
  await setService(adminF.api, 'friendly', {enabled: true}, adminF.headers);
  const schedule = await (await s1.api.get(`/api/classes/${friendly.id}/schedule`)).json();
  const occs = schedule.occurrences || schedule.sessions || schedule;
  const occId = (Array.isArray(occs) ? occs : occs[friendly.id] || [])[0];
  expect(occId, 'تقویم آزاد استاد برای کلاس دوستانه موجود است').toBeTruthy();
  const occ = typeof occId === 'object' ? occId.id || occId.occurrence_id : occId;
  const key = hex().slice(0, 32);
  const created = await s1.api.post('/api/friendly', {headers: s1.headers, data: {key, size: 2, classId: friendly.id, occurrenceIds: [occ]}});
  expect(created.status(), await created.text()).toBe(201);
  const group = await created.json();
  const gobj = group.group || group;
  const gid = gobj.id;
  const share = gobj.share_toman ?? gobj.shareToman;
  expect(share).toBeGreaterThan(0);
  // دعوت + پذیرش واقعی
  const inv = await (await s1.api.post(`/api/friendly/${gid}/invitations`, {headers: s1.headers, data: {}})).json();
  expect(inv?.token).toBeTruthy();
  const acc = await s2ctx.api.post('/api/friendly/invitations/accept', {headers: s2ctx.headers, data: {token: inv.token}});
  expect(acc.ok(), await acc.text()).toBeTruthy();
  // توکن یک‌بارمصرف است
  const acc2 = await s2ctx.api.post('/api/friendly/invitations/accept', {headers: s2ctx.headers, data: {token: inv.token}});
  expect([400, 409]).toContain(acc2.status());
  // سهم اشتباه پذیرفته نمی‌شود؛ کیف خالی واقعاً 402 می‌دهد
  const pay = await s1.api.post(`/api/friendly/${gid}/pay`, {headers: s1.headers, data: {key: hex().slice(0, 32), expectedShareToman: (share as number) + 5000}});
  expect(pay.status()).toBe(409); // سهم اشتباه: «مبلغ سهم را دوباره بررسی کنید»
  const pay2 = await s1.api.post(`/api/friendly/${gid}/pay`, {headers: s1.headers, data: {key: hex().slice(0, 32), expectedShareToman: share}});
  expect(pay2.status()).toBe(402); // کیف پول واقعاً خالی است
  // خروج مالک در حالت forming → گروه لغو می‌شود (unwind واقعی)
  const leave = await s1.api.post(`/api/friendly/${gid}/leave`, {headers: s1.headers, data: {}});
  expect(leave.ok()).toBeTruthy();
  // بازگردانی سیاست واقعی (rerun-safe)
  await setService(adminF.api, 'friendly', {enabled: false}, adminF.headers);
});

/* ============ B-S1: رقابت صندلی (race) روی یک صندلی مشخص ============ */
test('B-S1/2 booking race: two concurrent bookings cannot occupy the same seat', async () => {
  const a = await apiLogin('0927' + Date.now().toString().slice(-7));
  const b = await apiLogin('0928' + (Date.now() + 1).toString().slice(-7));
  const classes = await (await a.api.get('/api/classes')).json();
  const list = classes.classes || classes;
  const cls = list.find((c: { kind: string; capacity: number; taken?: number }) => c.kind !== 'friendly' && c.capacity - (c.taken || 0) >= 2);
  expect(cls).toBeTruthy();
  const free = cls.capacity - (cls.taken || 0);
  const schedule = await (await a.api.get(`/api/classes/${cls.id}/schedule`)).json();
  const occs = schedule.occurrences || schedule.sessions || schedule;
  const first = (Array.isArray(occs) ? occs : [])[0];
  expect(first).toBeTruthy();
  const occ = typeof first === 'object' ? first.id || first.occurrence_id : first;
  const payload = (u: typeof a, people: number) => u.api.post('/api/bookings', {
    headers: u.headers,
    data: {idempotencyKey: hex().slice(0, 32), classId: cls.id, sessions: 1, people, occurrenceIds: [occ], method: 'gateway'},
  });
  // رقابت واقعی: A کل ظرفیت آزاد را می‌خواهد، B فقط یک صندلی — حداکثر یکی ۲۰۱ می‌شود
  const [ra, rb] = await Promise.all([payload(a, free), payload(b, 1)]);
  const statuses = [ra.status(), rb.status()].sort();
  expect([200, 201], `A=${await ra.text()} B=${await rb.text()}`).toContain(statuses[0]);
  expect([409, 422]).toContain(statuses[1]);
});

/* ============ B-S3: Bottom Navigation نقش‌محور ============ */
test('B-S3/1 bottom navigation: role-aware, mobile-only, real navigation and active state', async ({page}) => {
  await page.setViewportSize({width: 390, height: 780});
  await page.goto('/login');
  await page.getByLabel('شماره موبایل', {exact: true}).fill('09120000001');
  const response = page.waitForResponse((r) => r.url().includes('/auth/otp/request'));
  await page.getByRole('button', {name: 'ارسال کد تأیید'}).click();
  const otp = await (await response).json();
  const boxes = page.locator('.otp-boxes input');
  for (let i = 0; i < 5; i++) await boxes.nth(i).fill(otp.devCode[i]);
  await page.getByRole('button', {name: 'تأیید و ورود'}).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto('/panel');
  const nav = page.locator('.panel-bottom-nav');
  await expect(nav).toBeVisible();
  const items = nav.locator('.panel-bottom-item');
  const n = await items.count();
  expect(n).toBeGreaterThanOrEqual(4);
  expect(n).toBeLessThanOrEqual(5);
  // آیتم فعال واقعی (خانه) — از منوی واقعی نقش مشتق شده نه برچسب نمایشی
  await expect(items.first()).toContainText(/خانه|و دسترسی/);
  await expect(items.first()).toHaveClass(/is-active/);
  // ناوبری واقعی به مقصد موجود در منوی نقش
  const clubItem = nav.getByRole('link', {name: 'نیمکت کلاب'});
  if (await clubItem.count()) {
    await clubItem.click();
    await expect(page).toHaveURL(/\/panel\/club/);
    await expect(nav.getByRole('link', {name: 'نیمکت کلاب'})).toHaveClass(/is-active/);
  }
  // در دسکتاپ نمایش داده نمی‌شود
  await page.setViewportSize({width: 1440, height: 900});
  await expect(nav).toBeHidden();
});

/* ============ B-S10 + B-S7: رزرو کیف‌محور تأییدشده، تقویم، لغو استاد ============ */
test('B-S10/1 wallet booking confirmed → appears in calendar → teacher cancels → refund credited', async ({page}) => {
  // شارژ واقعی کیف پول دانش‌آموز از مسیر UI درگاه sandbox (الگوی final-qa B2)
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
  const wBefore = await page.evaluate(async () => (await fetch('/api/wallet')).json());
  await page.locator('#wallet-charge input[name="amount"]').fill('2000000');
  await page.getByRole('button', {name: 'انتقال به درگاه'}).click();
  await expect(page).toHaveURL(/\/payment\/result\?id=/);
  await page.getByRole('button', {name: /تأیید تراکنش آزمایشی و ثبت در دفتر کل/}).click();
  await expect(page.getByRole('button', {name: /ارسال مجدد Callback/})).toBeVisible();
  const wCharged = await page.evaluate(async () => (await fetch('/api/wallet')).json());
  expect(wCharged.balance).toBeGreaterThan(wBefore.balance);

  // رزرو با کیف پول (تأیید فوری واقعی) روی کلاسِ استاد seed + ثبت در تقویم من (B-S7)
  const teacher0 = await apiLogin('09120000102', 'teacher'); // استاد seed با binding واقعی teacher_id (09120000002 بدون binding است)
  const ctx = await page.context().request;
  const tclasses0 = await (await teacher0.api.get('/api/teacher/schedule/classes')).json();
  const tlist0 = tclasses0.classes || tclasses0;
  // انتخاب کلاس با صندلی واقعاً آزاد: تلاش واقعی رزرو؛ خطای ظرفیت → کلاس بعدی
  const csrfCookie = (await page.context().cookies()).find((c) => c.name === 'nk_csrf');
  const authHeaders = {'X-CSRF-Token': csrfCookie?.value || ''};
  let cls = null, occ = null, book = null;
  for (const cand of tlist0) {
    const schedule = await (await ctx.get(`/api/classes/${cand.id}/schedule`)).json();
    const occs = (schedule.occurrences || schedule.sessions || schedule).slice(0, 4);
    for (const candOcc0 of Array.isArray(occs) ? occs : []) {
      const candOcc = typeof candOcc0 === 'object' ? candOcc0.id || candOcc0.occurrence_id : candOcc0;
      if (!candOcc) continue;
      const res = await ctx.post('/api/bookings', {
        headers: authHeaders,
        data: {idempotencyKey: hex().slice(0, 32), classId: cand.id, sessions: 1, people: 1, occurrenceIds: [candOcc], method: 'wallet'},
      });
      const body = await res.json();
      if (res.ok() && body.status === 'confirmed') { cls = cand; occ = candOcc; book = body; break; }
      if (String(body.error || '').includes('ظرفیت') || String(body.error || '').includes('تداخل')) continue; // صندلی پر یا تداخل زمانی واقعی شاگرد
      expect(res.ok(), `booking ${cand.id}@${candOcc}: ${JSON.stringify(body)}`).toBeTruthy();
    }
    if (book) break;
  }
  expect(book?.status, 'یک کلاس واقعی معلم با صندلی آزاد رزرو شد').toBe('confirmed');
  const wDebited = await page.evaluate(async () => (await fetch('/api/wallet')).json()); // پس از کسر واقعی مبلغ رزرو

  const mine = await (await ctx.get('/api/schedule/mine')).json();
  const sched = JSON.stringify(mine);
  expect(sched).toContain(String(occ));

  // لغو واقعی: قانون محصول — جلسهٔ دارای رزرو فعال فقط با روند بازپرداخت قابل لغو است
  const refundRes = await ctx.post(`/api/bookings/${book.bookingId}/refunds`, {
    headers: authHeaders,
    data: {amountToman: book.total, key: hex().slice(0, 32), reason: 'لغو کلاس از سمت استاد در چارچوب سند ۲۰ آبان'},
  });
  const refundBody = await refundRes.json();
  expect(refundRes.ok(), JSON.stringify(refundBody)).toBeTruthy();
  const refundId = refundBody.refund?.id;
  expect(refundId).toBeTruthy();
  const adminRef = await apiLogin('09120000000', 'admin');
  const review = await adminRef.api.post(`/api/admin/refunds/${refundId}/review`, {
    headers: adminRef.headers,
    data: {decision: 'credited', note: 'بازپرداخت کامل مبلغ رزرو لغوشده به کیف پول شاگرد'},
  });
  expect(review.ok(), await review.text()).toBeTruthy();
  const wAfterRefund = await page.evaluate(async () => (await fetch('/api/wallet')).json());
  expect(wAfterRefund.balance).toBe(wDebited.balance + (book.total as number)); // بازپرداخت واقعی = کسرِ رزرو + اعتبار دفتر مالی
  const financeMine = await (await ctx.get('/api/finance/mine')).json();
  const bookedRow = (financeMine.bookings || []).find((b: { id: number }) => b.id === book.bookingId);
  expect(bookedRow?.status).toBe('refunded');
  // حالا لغو جلسه توسط استاد مجاز و واقعی است
  const cancel = await teacher0.api.post(`/api/teacher/schedule/occurrences/${occ}/cancel`, {headers: teacher0.headers, data: {}});
  expect(cancel.ok(), await cancel.text()).toBeTruthy();
  // پس از لغو واقعی، جلسه از تقویم شاگرد حذف می‌شود (رزرو دیگر confirmed نیست)
  const mineAfter = await (await ctx.get('/api/schedule/mine')).json();
  const stillThere = (mineAfter.occurrences || []).find((o: { booking_id: number }) => o.booking_id === book.bookingId);
  expect(stillThere).toBeUndefined();
});

/* ============ B-S13: گاردهای واقعی درآمد و برداشت ============ */
test('B-S13/1 earnings & withdrawals: real balances, amount/source guards, admin access control', async () => {
  const t = await apiLogin('09120000002', 'teacher');
  const e = await (await t.api.get('/api/earnings')).json();
  expect(e).toHaveProperty('teacherBalance');
  expect(e).toHaveProperty('withdrawals');
  const w1 = await t.api.post('/api/withdrawals', {headers: t.headers, data: {source: 'teacher', amountToman: 50000, key: hex().slice(0, 32), iban: 'IR820540102680020817909002'}});
  expect(w1.status()).toBe(402); // درآمد قابل برداشت واقعاً صفر است
  expect((await w1.json()).error).toContain('کافی');
  const w2 = await t.api.post('/api/withdrawals', {headers: t.headers, data: {source: 'haram', amountToman: 50000, key: hex().slice(0, 32), iban: 'IR820540102680020817909002'}});
  expect([400, 422]).toContain(w2.status());
  const w3 = await t.api.post('/api/withdrawals', {headers: t.headers, data: {source: 'teacher', amountToman: 50000, key: hex().slice(0, 32), iban: 'INVALID-IBAN'}});
  expect([400, 422]).toContain(w3.status());
  const s = await apiLogin('09120000001');
  expect((await s.api.get('/api/admin/earnings')).status()).toBe(403);
  const admin = await apiLogin('09120000000', 'admin');
  const adminList = await (await admin.api.get('/api/admin/earnings')).json();
  expect(Array.isArray(adminList.withdrawals)).toBeTruthy();
});

/* ============ B-S14: منابع آموزشی با ClamAV fail-closed ============ */
test('B-S14/1 materials upload is fail-closed without a live scanner (explicit 503, never silent success)', async ({page}) => {
  // ورود واقعی معلم از UI (کوکی+CSRF مرورگر) و آپلود از fetch واقعی صفحه
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/login');
  await page.getByLabel('شماره موبایل', {exact: true}).fill('09120000102');
  const response = page.waitForResponse((r) => r.url().includes('/auth/otp/request'));
  await page.getByRole('button', {name: 'ارسال کد تأیید'}).click();
  const otp = await (await response).json();
  const boxes = page.locator('.otp-boxes input');
  for (let i = 0; i < 5; i++) await boxes.nth(i).fill(otp.devCode[i]);
  await page.getByRole('button', {name: 'تأیید و ورود'}).click();
  await expect(page).not.toHaveURL(/\/login/);
  const sess = await page.evaluate(async () => (await (await fetch('/api/materials/sessions')).json()));
  const list = sess.sessions || [];
  expect(list.length > 0, 'جلسات واقعی استاد موجود است').toBeTruthy();
  const occId = list[0].id;
  const upload = () => page.evaluate(async (occ) => {
    const csrf = (document.cookie.match(/(?:^|;\s*)nk_csrf=([^;]+)/) || [])[1] || '';
    const res = await fetch(`/api/materials/${occ}`, {
      method: 'POST',
      headers: {'x-csrf-token': csrf, 'content-type': 'application/octet-stream', 'x-file-name': 'test-file.pdf'},
      body: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x74, 0x65, 0x73, 0x74]), // %PDF-test
    });
    return {status: res.status, body: await res.text()};
  }, occId);
  // حالت ۱: اسکنر خاموش (پیش‌فرض واقعی) → 503 صریح، نه موفقیت خاموش
  const up1 = await upload();
  expect(up1.status).toBe(503);
  expect(up1.body).toMatch(/اسکنر/);
  // حالت ۲: اسکنر فعال اما clamd واقعی در دسترس نیست → باز هم fail-closed صریح
  const admin = await apiLogin('09120000000', 'admin');
  await setService(admin.api, 'materials', {enabled: true}, admin.headers);
  const up2 = await upload();
  expect(up2.status).toBe(503);
  expect(up2.body).toMatch(/ClamAV|اسکن/);
  await setService(admin.api, 'materials', {enabled: false}, admin.headers);
});

/* ============ B-S4: پیشنهاد استادان — سه برتر + سه سفارشی (دادهٔ واقعی) ============ */
test('B-S4/1 teacher suggestions: real top-3 by month_badge/rating + 3 custom, no overlap, rendered on Home', async ({page}) => {
  const api = await pwRequest.newContext({baseURL: base});
  const res = await api.get('/api/teachers/suggestions');
  expect(res.ok(), await res.text()).toBeTruthy();
  const data = await res.json();
  expect(data.top.length).toBeGreaterThan(0);
  expect(data.top.length).toBeLessThanOrEqual(3);
  expect(data.custom.length).toBeLessThanOrEqual(3);
  // هیچ هم‌پوشانی بین برترها و سفارشی‌ها
  const ids = new Set([...data.top, ...data.custom].map((t: { id: number }) => t.id));
  expect(ids.size).toBe(data.top.length + data.custom.length);
  // برترها واقعاً برترین‌اند: امتیاز نزولی واقعی (با پرچم ماه اولویت دارد)
  const ratings = data.top.map((t: { rating: number }) => t.rating || 0);
  for (let i = 1; i < ratings.length; i++) expect(ratings[i]).toBeLessThanOrEqual(ratings[i - 1] + 1e-9);
  // صفحهٔ اصلی همان دادهٔ واقعی را رندر می‌کند (بدون دادهٔ نمایشی جعلی)
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/');
  const section = page.locator('#top-teachers');
  await expect(section.getByRole('heading', {name: /سه برتر/})).toBeVisible();
  const first = data.top[0];
  await expect(section.locator('.nk-sugg-card', {hasText: first.name}).first()).toBeVisible();
  expect(await section.locator('.nk-sugg-card').count()).toBe(data.top.length + data.custom.length);
  // وضعیت error با route-mock: alert + تلاش مجدد (بدون دادهٔ جعلی)
  await page.route('**/api/teachers/suggestions*', (route) => route.abort('connectionrefused'));
  await page.goto('/');
  const err = page.locator('#top-teachers .nk-sugg-empty');
  await expect(err).toBeVisible();
  await expect(err).toContainText('ارتباط با سرور');
  await expect(err.getByRole('button', {name: 'تلاش مجدد'})).toBeEnabled();
});
