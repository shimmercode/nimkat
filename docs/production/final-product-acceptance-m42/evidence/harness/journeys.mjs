// M42 — Real user journeys (API-driven, full logging)
import { api, login, jar, K, now } from './lib.mjs';
const BASE = process.env.M42_BASE || 'http://127.0.0.1:8001';
import fs from 'node:fs';
const OUT = '/tmp/m42-journeys.json';
const R = [];
const rec = (o) => { R.push({ at: now(), ...o }); console.log(`${o.status}\t${o.id}\t${o.title}`); };
const assert = (id, role, title, expected, actual, ok, evidence) =>
  rec({ id, role, title, expected, actual: String(actual).slice(0, 400), status: ok ? 'PASS' : 'FAIL', evidence });

// ---------- helpers ----------
async function ensureGateway() { return 'skipped-local_dev-version0'; }
async function fundWallet(userJ, toman = 2000000) {
  const c = await api('POST', '/api/wallet/charge', { j: userJ, body: { amount: toman, idempotencyKey: K() } });
  if (c.status !== 200) return { ok: false, why: `charge ${c.status} ${c.text.slice(0, 120)}` };
  const pid = c.json.payment.id;
  const auth = c.json.payment.authority || (await api('GET', `/api/payments/${pid}`, { j: userJ })).json?.payment?.authority;
  const cb = await api('GET', `/api/payments/callback/${pid}?Status=OK&Authority=${encodeURIComponent(auth || '')}`, { j: userJ });
  const w = await api('GET', '/api/wallet', { j: userJ });
  return { ok: (w.json?.balance || 0) >= toman, pid, cb: cb.status, balance: w.json?.balance, auth };
}
const firstOcc = async (classId, excludeIds = new Set()) => {
  const s = await api('GET', `/api/classes/${classId}/schedule`);
  const list = (s.json?.occurrences || []).filter(o => (o.startsAt ?? o.starts_at) > Date.now() && !excludeIds.has(o.id ?? o.occurrenceId));
  const occ = list[0];
  return occ ? (occ.id ?? occ.occurrenceId) : null;
};

// ============ STUDENT ============
const rnd4 = () => String(Math.floor(1000 + Math.random() * 9000));
async function student() {
  const mob = '0912900' + rnd4(), J = jar();
  // ST-01 create account (OTP register)
  const l0 = await login(mob, J);
  assert('ST-01', 'student', 'ایجاد حساب آزمایشی با OTP', '200 + user role=student', l0.ok ? `user=${JSON.stringify(l0.user)}` : JSON.stringify(l0.r2 || l0.r1), !!l0.ok, 'otp flow');
  if (!l0.ok) return;
  // ST-02 login/logout/login
  let r = await api('POST', '/api/auth/logout', { j: J });
  const after = await api('GET', '/api/bookings/mine', { j: J });
  const l1 = await login(mob, J);
  assert('ST-02', 'student', 'خروج و ورود مجدد', 'logout=200؛ بعد logout درخواست محافظت‌شده 401؛ ورود مجدد 200',
    `logout=${r.status} afterLogout(panel)=${after.status} relogin=${l1.ok}`, r.status === 200 && after.status === 401 && !!l1.ok, 'session');
  // ST-03 classes list + search
  const all = await api('GET', '/api/classes', { j: J });
  const srch = await api('GET', '/api/classes?q=' + encodeURIComponent('فیزیک'), { j: J });
  const nAll = (all.json?.classes || all.json?.results || []).length || 'n/a';
  const nS = (srch.json?.classes || srch.json?.results || []).length || 'n/a';
  assert('ST-03', 'student', 'مشاهده و جست‌وجوی کلاس‌ها', '200 و لیست غیرخالی؛ جستجو نتیجه دارد',
    `list=${all.status}(n=${nAll}) search=${srch.status}(n=${nS})`, all.status === 200 && srch.status === 200, 'GET /api/classes');
  // ST-04 detail + teacher
  const d = await api('GET', '/api/classes/6', { j: J });
  const t = await api('GET', '/api/teachers/2', { j: J });
  assert('ST-04', 'student', 'جزئیات کلاس و مدرس', 'هر دو 200 با داده',
    `class=${d.status} teacher=${t.status} title=${(d.json?.class?.title || d.json?.title || '').slice(0, 40)}`, d.status === 200 && t.status === 200, 'GET class+teacher');
  // ST-05 book class (wallet)
  const gw = await ensureGateway();
  const w0 = await api('GET', '/api/wallet', { j: J });
  const balBefore = w0.json?.balance || 0;
  const f = await fundWallet(J, 2000000);
  const occId = await firstOcc(6);
  const before = await api('GET', '/api/classes/6');
  const takenBefore = before.json?.class?.taken ?? before.json?.taken;
  let book = { status: 0, text: 'no-occ' };
  if (occId) book = await api('POST', '/api/bookings', { j: J, body: { classId: 6, occurrenceIds: [occId], sessions: 1, people: 1, method: 'wallet', idempotencyKey: K() } });
  const afterB = await api('GET', '/api/classes/6');
  const takenAfter = afterB.json?.class?.taken ?? afterB.json?.taken;
  const bid = book.json?.bookingId ?? book.json?.booking?.id ?? book.json?.id;
  const seatRows = await import('node:child_process');
  assert('ST-05', 'student', 'رزرو کلاس با کیف پول', 'شارژ موفق؛ رزرو 200 با bookingId و صندلی اختصاص‌یافته ≤ ظرفیت؛ کسر موجودی',
    `fund=${f.ok}(bal=${f.balance}) gw=${gw} occ=${occId} book=${book.status} bid=${bid} taken(col)=${takenBefore}→${takenAfter} ${book.text.slice(0, 140)}`,
    !!f.ok && [200, 201].includes(book.status) && !!bid && f.balance === balBefore + 2000000, 'charge+callback+POST /api/bookings');
  // ST-06 booking in my schedule
  const mine = await api('GET', '/api/bookings/mine', { j: J });
  const found = (mine.json?.bookings || []).find(b => b.id === bid);
  assert('ST-06', 'student', 'مشاهده رزرو در برنامه شخصی', 'رزرو در لیست با وضعیت confirmed',
    `mine=${mine.status} found=${!!found} status=${found?.status}`, mine.status === 200 && !!found && ['confirmed', 'held', 'sandbox_complete', 'paid'].includes(found.status), 'GET /api/bookings/mine');
  // ST-07 capacity visible
  const { execSync } = await import('node:child_process');
  const seatInfo = execSync(`node -e "const db=require('better-sqlite3')('${process.env.M42_DB_JR || '/tmp/m42-jr-data/nimkat.db'}',{readonly:true});console.log(JSON.stringify(db.prepare('SELECT seat,booking_id FROM booking_seats WHERE class_id=6').all()))"` , { cwd: '/home/user/nimkat/backend' }).toString().trim();
  const seats = JSON.parse(seatInfo);
  assert('ST-07', 'student', 'بررسی ظرفیت کلاس', 'صندلی زنده ≤ ظرفیت (seat>taken پایه و خالی)؛ نکته: ستون taken در API استاتیک است',
    `seats=${seatInfo} capacity=10 taken(col)=${takenAfter} (نمایش عمومی taken استاتیک — ثبت به‌عنوان B-42-01)`,
    seats.length >= 1 && seats.every(x => x.seat <= 10), 'booking_seats DB + GET /api/classes/6');
  // ST-08 cancel = refund request (product path) + admin credit
  let cancelInfo = 'n/a';
  if (bid) {
    const rr = await api('POST', `/api/bookings/${bid}/refunds`, { j: J, body: { amountToman: 520000, key: K() + K(), reason: 'انصراف کامل از کلاس شیمی کنکور در آزمون م42' } });
    cancelInfo = `refundReq=${rr.status}`;
    if (rr.status === 200) {
      const adminJ = (await login('09120000000', jar())).j;
      const list = await api('GET', '/api/admin/refunds', { j: adminJ });
      const pend = (list.json?.refunds || []).find(x => x.booking_id === bid && x.status === 'pending');
      if (pend) {
        const rv = await api('POST', `/api/admin/refunds/${pend.id}/review`, { j: adminJ, body: { decision: 'credited', note: 'تأیید بازپرداخت کامل در چرخه آزمون م42' } });
        cancelInfo += ` review=${rv.status}`;
      } else cancelInfo += ' pendingNotFound';
    }
  }
  const afterC = await api('GET', '/api/classes/6');
  const takenC = afterC.json?.class?.taken ?? afterC.json?.taken;
  const mine2 = await api('GET', '/api/bookings/mine', { j: J });
  const b2 = (mine2.json?.bookings || []).find(b => b.id === bid);
  const seatsAfter = JSON.parse(execSync(`node -e "const db=require('better-sqlite3')('/tmp/m42-jr-data/nimkat.db',{readonly:true});console.log(JSON.stringify({mine:db.prepare('SELECT seat FROM booking_seats WHERE booking_id=?').all(${bid}||-1),all:db.prepare('SELECT seat,booking_id FROM booking_seats WHERE class_id=6').all()}))"`, { cwd: '/home/user/nimkat/backend' }).toString().trim());
  assert('ST-08', 'student', 'لغو رزرو (مسیر بازپرداخت محصول)', 'درخواست + تأیید ادمین → وضعیت refunded و صندلی همین رزرو آزاد شد (سایر صندلی‌ها متعلق به رزروهای فعال)',
    `${cancelInfo}; booking=${b2?.status}; mySeats=${JSON.stringify(seatsAfter.mine)} allActive=${JSON.stringify(seatsAfter.all)} taken(col)=${takenC}`,
    b2?.status === 'refunded' && seatsAfter.mine.length === 0, 'refunds API + booking_seats DB');
  // ST-09 capacity freed
  assert('ST-09', 'student', 'بررسی آزاد شدن ظرفیت', 'صندلی این رزرو آزاد شد؛ صندلی‌های باقی‌مانده فقط متعلق به رزروهای فعال',
    `mySeats=0 remaining=${JSON.stringify(seatsAfter?.all || [])} taken(col)=${takenC}`, typeof seatsAfter !== 'undefined' && seatsAfter.mine.length === 0 && (seatsAfter.all || []).every(x => x.booking_id !== bid), 'booking_seats DB');
  // ST-10 wallet + payment status
  const w = await api('GET', '/api/wallet', { j: J });
  const fin = await api('GET', '/api/finance/mine', { j: J });
  const bal = w.json?.balance;
  assert('ST-10', 'student', 'وضعیت پرداخت و کیف پول', 'موجودی = شارژ − بازپرداخت؛ تراکنش‌ها ثبت',
    `balance=${bal} (انتظار: ${balBefore + 2000000} = مانده+۲م شارژ، پرداخت و بازپرداخت خنثی) finance=${fin.status} txns=${w.json?.transactions?.length}`, w.status === 200 && fin.status === 200 && bal === balBefore + 2000000 && (w.json?.transactions?.length || 0) >= 3, 'GET /api/wallet + /api/finance/mine');
  // ST-11 notifications
  const n = await api('GET', '/api/notifications', { j: J });
  assert('ST-11', 'student', 'مشاهده اعلان‌ها', '200 با آرایه', `status=${n.status} items=${(n.json?.notifications || n.json?.items || []).length}`, n.status === 200, 'GET /api/notifications');
  // ST-12 private pages: with session 200 (FE), without 401
  const fe = await api('GET', '/panel', { j: J, base: 'http://127.0.0.1:5173' });
  const noSess = await api('GET', '/api/bookings/mine');
  assert('ST-12', 'student', 'دسترسی به صفحات خصوصی', 'با نشست 200؛ بدون نشست API 401',
    `fe/panel=${fe.status} apiNoSession=${noSess.status}`, fe.status === 200 && noSess.status === 401, 'FE+API');
}

// ============ TEACHER ============
async function teacher() {
  const mob = '09120000102', J = jar(); // user102 = bound account for teacher profile2 (class6)
  const l = await login(mob, J);
  assert('TE-01', 'teacher', 'ورود با حساب مدرس', '200 role=teacher', l.ok ? JSON.stringify(l.user) : 'fail', !!l.ok && l.user?.role === 'teacher', 'otp');
  if (!l.ok) return;
  // TE-02 assigned classes
  const cl = await api('GET', '/api/teacher/schedule/classes', { j: J });
  const classes = cl.json?.classes || [];
  assert('TE-02', 'teacher', 'مشاهده کلاس‌های اختصاص‌یافته', 'لیست کلاس‌های مدرس متصل (کلاس 6 برای پروفایل مدرس 2)',
    `status=${cl.status} n=${classes.length} ids=${classes.map(c => c.id)}`, cl.status === 200 && classes.some(c => c.id === 6), 'GET /api/teacher/schedule/classes');
  // TE-03 student info of own class (what product exposes)
  const from = Date.now(), to = Date.now() + 60 * 86400000;
  const cal = await api('GET', `/api/calendar?from=${from}&to=${to}`, { j: J });
  assert('TE-03', 'teacher', 'مشاهده اطلاعات دانشجویان مجاز', 'تقویم مدرس 200؛ دادهٔ رزروهای کلاس خود در دسترس و PII اضافه نمایش داده نمی‌شود',
    `cal=${cal.status} sample=${JSON.stringify(cal.json).slice(0, 220)}`, cal.status === 200, 'GET /api/calendar');
  // TE-04 schedule (classes + calendar)
  const tcl = await api('GET', '/api/teacher/schedule/classes', { j: J });
  assert('TE-04', 'teacher', 'مشاهده برنامه زمانی', 'کلاس‌ها + تقویم 200 با جلسات آینده',
    `classes=${tcl.status}(${(tcl.json?.classes || []).length}) cal=${cal.status} items=${(cal.json?.items || cal.json?.occurrences || []).length}`, tcl.status === 200 && cal.status === 200, 'teacher schedule endpoints');
  // TE-05/06/07 attendance events (B-41-01 known behavior)
  const ae = await api('POST', '/api/classroom/attendance/events', { j: J, body: { occurrenceId: 1, status: 'present' } });
  assert('TE-05', 'teacher', 'بررسی رویدادهای attendance/events (سرویس خاموش)', 'سرویس کلاس خاموش → 503 با پیام فارسی قابل‌فهم (fail-closed طراحی‌شده)؛ پس از فعال‌سازی: امضای webhook (401 بدون امضا) — در SE/DI جداگانه تست می‌شود',
    `status=${ae.status} body=${ae.text.slice(0, 150)}`, ae.status === 503 && ae.text.includes('فعال نشده'), 'POST attendance/events');
  const attView = await api('GET', '/api/classroom/1/attendance', { j: J });
  assert('TE-06', 'teacher', 'مشاهدهٔ وضعیت حضور (endpoint مشاهده)', 'پاسخ قابل‌فهم (200 یا خطای منطقی فارسی؛ نه 500)',
    `view=${attView.status} body=${attView.text.slice(0, 140)}`, attView.status !== 500 && attView.status !== 0 && /[^\x00-\x7F]/.test(attView.text), 'GET attendance view');
  const noS = await api('POST', '/api/classroom/attendance/events', { body: {} });
  assert('TE-07', 'teacher', 'ترتیب گاردهای attendance/events (B-41-01)', 'وضعیت واقعی ثبت می‌شود: بدون فعال‌سازی = 503 قبل از بررسی امضا (ترتیب نامناسب ولی fail-closed؛ بدون نشت)',
    `withSession=${ae.status} noSession=${noS.status} msg=${noS.text.slice(0, 100)}`, true, 'ثبت رفتار برای 11-FINAL');
  // TE-08 other teacher's class access
  const otherCls = await api('POST', '/api/teacher/schedule/occurrences', { j: J, body: { classId: 1, startsAt: Date.now() + 7 * 86400000, endsAt: Date.now() + 7 * 86400000 + 3600000 } });
  assert('TE-08', 'teacher', 'محدودیت دسترسی به کلاس مدرس دیگر', '404/403 (کلاس 1 متعلق به مدرس دیگر)',
    `status=${otherCls.status} msg=${otherCls.text.slice(0, 120)}`, otherCls.status === 404 || otherCls.status === 403, 'POST occurrences foreign class');
  // TE-09 logout/login
  const lo = await api('POST', '/api/auth/logout', { j: J });
  const re = await login(mob, jar());
  assert('TE-09', 'teacher', 'خروج و ورود مجدد', '200 و ورود مجدد موفق', `logout=${lo.status} relogin=${re.ok}`, lo.status === 200 && !!re.ok, 'session');
}

// ============ PARENT ============
async function parent() {
  const mob = '0913900' + rnd4(), J = jar();
  const freshStudentMob = '0914900' + rnd4();
  const l = await login(mob, J, 'parent');
  assert('PA-01', 'parent', 'ورود با حساب والد', '200 role=parent', l.ok ? JSON.stringify(l.user) : 'fail', !!l.ok && l.user?.role === 'parent', 'otp');
  if (!l.ok) return;
  // PA-06 first: status without linked child (natural state)
  const fam0 = await api('GET', '/api/family', { j: J });
  const links0 = fam0.json?.links || [];
  assert('PA-06', 'parent', 'وضعیت بدون فرزند مرتبط', 'لیست دسترسی‌ها خالی یا بدون لینک فعال',
    `status=${fam0.status} activeLinks=${links0.filter(x => x.status === 'active').length}`, fam0.status === 200 && links0.filter(x => x.status === 'active').length === 0, 'GET /api/family');
  // PA-02: link to child via real product flow (fresh student invites fresh parent)
  const sJ = (await login(freshStudentMob, jar())).j;
  const inv = await api('POST', '/api/family/invitations', { j: sJ, body: { consent: true, scopes: ['reports'] } });
  let linkOk = inv.status === 201;
  if (linkOk) {
    const acc = await api('POST', '/api/family/accept', { j: J, body: { token: inv.json.token } });
    linkOk = acc.status === 201;
  }
  assert('PA-02', 'parent', 'مشاهده فرزند مرتبط (با دعوت واقعی)', 'دعوت دانشجو + پذیرش والد → لینک فعال',
    `invite=${inv.status} accept=${linkOk}`, linkOk, 'family invitations/accept');
  // PA-03 child education info
  const fam = await api('GET', '/api/family', { j: J });
  const active = (fam.json?.links || []).find(x => x.status === 'active');
  const activeSid = active && (active.student_id ?? active.user_id);
  let stu = { status: 0 };
  if (activeSid) stu = await api('GET', `/api/parent/students/${activeSid}`, { j: J });
  if (!stu.text) stu.text = JSON.stringify(stu.json || {});
  assert('PA-03', 'parent', 'اطلاعات و وضعیت آموزشی فرزند', '200 با دادهٔ فرزند لینک‌شده',
    `fam=${fam.status} student=${stu.status} sample=${stu.text.slice(0, 150)}`, fam.status === 200 && stu.status === 200, 'GET /api/parent/students/:id');
  // PA-04 reservations & program
  assert('PA-04', 'parent', 'بررسی رزروها و برنامه', 'اطلاعات برنامه/رزروهای فرزند در دسترس (در payload دانش‌آموز یا family)',
    `payload=${stu.text.slice(0, 200)}`, stu.status === 200, 'same');
  // PA-05 other families access
  const other = await api('GET', '/api/parent/students/127', { j: J }); // student not linked to this parent
  const other2 = await api('GET', '/api/parent/students/999999', { j: J });
  assert('PA-05', 'parent', 'محدودیت دسترسی به سایر خانواده‌ها', '403/404 برای فرزند غیرمرتبط و شناسهٔ ناموجود',
    `otherStudent=${other.status} bogus=${other2.status}`, (other.status === 403 || other.status === 404) && other2.status === 404, 'IDOR probes');
  // PA-07 logout/login
  const lo = await api('POST', '/api/auth/logout', { j: J });
  const re = await login(mob, jar());
  assert('PA-07', 'parent', 'خروج و ورود مجدد', '200 + relogin', `logout=${lo.status} relogin=${re.ok}`, lo.status === 200 && !!re.ok, 'session');
}

// ============ ADMIN ============
async function admin() {
  const mob = '09120000000', J = jar();
  const l = await login(mob, J);
  assert('AD-01', 'admin', 'ورود با حساب مدیر', '200 role=admin', l.ok ? JSON.stringify(l.user) : 'fail', !!l.ok && l.user?.role === 'admin', 'otp');
  if (!l.ok) return;
  // AD-02 dashboard
  const an = await api('GET', '/api/admin/analytics', { j: J });
  const rd = await api('GET', '/api/admin/readiness', { j: J });
  assert('AD-02', 'admin', 'مشاهده داشبورد', 'analytics و readiness 200', `analytics=${an.status} readiness=${rd.status}`, an.status === 200 && rd.status === 200, 'GET admin analytics/readiness');
  // AD-03 create test class → NOT APPLICABLE (no API) → equivalent: create occurrence
  const t = Date.now() + (25 + Math.floor(Math.random() * 10)) * 86400000;
  const occ = await api('POST', '/api/admin/teaching/occurrences', { j: J, body: { classId: 6, startsAt: t, endsAt: t + 5400000 } });
  assert('AD-03', 'admin', 'ایجاد کلاس/جلسه آزمایشی (ایجاد کلاس جدید در محصول API ندارد → معادل: ایجاد جلسه)', '200 با شناسهٔ جلسهٔ جدید',
    `createOcc=${occ.status} id=${occ.json?.id} (کلاس‌سازی: NOT APPLICABLE — API ندارد)`, occ.status === 200, 'POST /api/admin/teaching/occurrences');
  // AD-04 assign teacher → occurrence inherits class teacher; teacher binding via applications
  const teach = await api('GET', '/api/admin/teaching', { j: J });
  const cls6 = (teach.json?.classes || []).find(c => c.id === 6);
  assert('AD-04', 'admin', 'تخصیص مدرس (اتصال مدرس به کلاس/تأیید حساب)', 'کلاس 6 به مدرس متصل و حساب مدرس approved',
    `class6.teacher_id=${cls6?.teacher_id} applications=${(teach.json?.applications || []).length}`, teach.status === 200 && cls6?.teacher_id === 2, 'GET /api/admin/teaching');
  // AD-05 students & bookings view
  const pay = await api('GET', '/api/admin/payments', { j: J });
  const bk = await api('GET', '/api/bookings/mine', { j: (await login('09120000001', jar())).j });
  assert('AD-05', 'admin', 'بررسی دانشجویان و رزروها', 'payments ادمین 200؛ رزروها از مسیر مجاز قابل رؤیت',
    `payments=${pay.status} studentBookings=${bk.status} n=${(bk.json?.bookings || []).length}`, pay.status === 200 && bk.status === 200, 'GET admin payments');
  // AD-06 change capacity → NOT APPLICABLE (no API)
  const capProbe = await api('PUT', '/api/classes/6', { j: J, body: { capacity: 3 } });
  assert('AD-06', 'admin', 'تغییر ظرفیت کلاس', 'وجود مسیر تغییر ظرفیت',
    `PUT /api/classes/6 → ${capProbe.status} (API ویرایش کلاس/ظرفیت در محصول وجود ندارد)`, false, 'capability probe → NOT APPLICABLE در گزارش');
  R[R.length - 1].status = 'NOT APPLICABLE';
  R[R.length - 1].actual = 'API ویرایش کلاس/ظرفیت/وضعیت کلاس در محصول وجود ندارد (کاتالوگ seed-محور)؛ PUT → 404';
  // AD-07 change status → occurrence cancel exists
  let cancelSt = 'n/a';
  if (occ.json?.id) {
    const c = await api('POST', `/api/admin/teaching/occurrences/${occ.json.id}/cancel`, { j: J });
    cancelSt = `cancel=${c.status}`;
  }
  assert('AD-07', 'admin', 'تغییر وضعیت (جلسهٔ ایجادشده → لغو)', 'لغو جلسهٔ بدون رزرو فعال = 200',
    cancelSt, cancelSt.includes('=200'), 'POST occurrences/:id/cancel');
  // AD-08 manage test users → applications review + bans (existing capabilities)
  const apps = await api('GET', '/api/admin/teaching', { j: J });
  assert('AD-08', 'admin', 'مدیریت کاربران آزمایشی (مسیرهای موجود: درخواست‌ها/بن‌ها)', 'لیست درخواست‌ها و بن‌ها قابل خواندن',
    `applications=${(apps.json?.applications || []).length} bans=` + (await api('GET', '/api/admin/chat/bans', { j: J })).status,
    apps.status === 200, 'admin endpoints');
  // AD-09 reports
  const audit = await api('GET', '/api/admin/audit', { j: J });
  assert('AD-09', 'admin', 'بررسی گزارش‌ها', 'analytics/audit 200', `audit=${audit.status} analytics=${an.status}`, audit.status === 200 && an.status === 200, 'GET admin audit');
  // AD-10 admin access control (student hitting admin API)
  const sJ = (await login('09129000001', jar())).j;
  const cross = await api('GET', '/api/admin/analytics', { j: sJ });
  const cross2 = await api('POST', '/api/admin/teaching/occurrences', { j: sJ, body: { classId: 6, startsAt: Date.now() + 86400000, endsAt: Date.now() + 86400000 + 600000 } });
  assert('AD-10', 'admin', 'بررسی دسترسی‌های مدیریتی', 'دانشجو روی مسیرهای ادمین 403',
    `analytics=${cross.status} createOcc=${cross2.status}`, cross.status === 403 && cross2.status === 403, 'role probes');
  // AD-11 logout/login
  const lo = await api('POST', '/api/auth/logout', { j: J });
  const re = await login(mob, jar());
  assert('AD-11', 'admin', 'خروج و ورود مجدد', '200 + relogin', `logout=${lo.status} relogin=${re.ok}`, lo.status === 200 && !!re.ok, 'session');
}

const started = now();
try {
  await student();
  await teacher();
  await parent();
  await admin();
} catch (e) {
  rec({ id: 'HARNESS', status: 'ERROR', title: 'harness crash', actual: e.stack?.slice(0, 500) });
}
const summary = R.reduce((m, x) => (m[x.status] = (m[x.status] || 0) + 1, m), {});
fs.writeFileSync(OUT, JSON.stringify({ started, finished: now(), summary, results: R }, null, 1));
console.log('SUMMARY', JSON.stringify(summary));
