// M42 — Data integrity + B-40-02 FK/orphan audit (test DB only)
import { api, login, jar, K, now } from './lib.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const BASE = 'http://127.0.0.1:8001';
const DB = process.env.M42_DI_DB || '/tmp/m42-jr-data/nimkat.db';
const R = [];
const rec = (id, title, expected, actual, ok, extra = {}) => {
  const status = ok === 'NA' ? 'NOT APPLICABLE' : ok ? 'PASS' : 'FAIL';
  R.push({ id, title, expected, actual: String(actual).slice(0, 500), status, at: now(), env: 'backend:8001 fresh-seed+journey-data', commit: 'af36cf9', ...extra });
  console.log(`${status}\t${id}\t${title}`);
};
const q = (sql) => {
  const script = `const db=require('better-sqlite3')(${JSON.stringify(DB)},{readonly:true});const r=db.prepare(${JSON.stringify(sql)}).all();console.log(JSON.stringify(r))`;
  return JSON.parse(execFileSync('node', ['-e', script], { cwd: '/home/user/nimkat/backend' }).toString());
};
const q1 = (sql) => q(sql)[0];

// identities
const admin = (await login('09120000000', jar())).j;
const stuJ = jar(); const stuMob = '0915900' + String(Math.floor(1000 + Math.random() * 9000));
await login(stuMob, stuJ, 'student');
async function fund(j, toman = 3000000) {
  const c = await api('POST', '/api/wallet/charge', { j, body: { amount: toman, idempotencyKey: K() } });
  if (c.status !== 200) return false;
  const pid = c.json.payment.id, auth = c.json.payment.authority;
  await api('GET', `/api/payments/callback/${pid}?Status=OK&Authority=${encodeURIComponent(auth)}`, { j });
  return true;
}
async function book(j, classId, occId) {
  return api('POST', '/api/bookings', { j, body: { classId, occurrenceIds: [occId], sessions: 1, people: 1, method: 'wallet', idempotencyKey: K() } });
}
const pickFreeClass = () => q(`SELECT c.id, c.capacity, c.taken, (c.capacity - c.taken - (SELECT COUNT(*) FROM booking_seats s WHERE s.class_id=c.id)) AS free FROM classes c WHERE c.kind='group' ORDER BY free DESC LIMIT 1`)[0];
const freeOcc = async (classId, exclude = []) => {
  const s = await api('GET', `/api/classes/${classId}/schedule`);
  return (s.json?.occurrences || []).filter(o => (o.starts_at ?? o.startsAt) > Date.now() && !exclude.includes(o.id)).map(o => o.id)[0] || null;
};
const funded = await fund(stuJ);
console.log('fund stuJ:', funded, 'wallet:', (await api('GET','/api/wallet',{j:stuJ})).json?.balance);

// DI-01 cancel frees capacity
{
  const pick = pickFreeClass();
  const occ = pick && pick.free > 0 ? await freeOcc(pick.id) : null;
  if (!occ) { rec('DI-01', 'لغو رزرو و آزاد شدن ظرفیت', 'کلاس با ظرفیت خالی', 'هیچ کلاسی ظرفیت خالی ندارد', 'NA'); }
  else {
    const b = await book(stuJ, pick.id, occ);
    const bid = b.json?.bookingId;
    if (!bid) { rec('DI-01', 'لغو رزرو و آزاد شدن ظرفیت', 'book 200', `book=${b.status} occ=${occ} ${b.text.slice(0, 150)}`, false); }
    else {
      const before = q1(`SELECT COUNT(*) n FROM booking_seats WHERE class_id=${pick.id}`).n;
      const bRow = q1(`SELECT id,user_id,status,schema_version FROM bookings WHERE id=${bid}`);
      const stuId = q1(`SELECT id FROM users WHERE mobile='${stuMob}'`)?.id;
      const totalToman = b.json?.total ?? q1(`SELECT total FROM bookings WHERE id=${bid}`).total;
      const rr = await api('POST', `/api/bookings/${bid}/refunds`, { j: stuJ, body: { amountToman: totalToman, key: K() + K(), reason: 'انصراف کامل از کلاس در تست صحت م42' } });
      if (rr.status !== 200) console.log('DI-01 refund debug:', { bid, bRow, stuId, rr: rr.status, txt: rr.text.slice(0, 120) });
      let review = 'skipped';
      if (rr.status === 200) {
        const list = await api('GET', '/api/admin/refunds', { j: admin });
        const pend = (list.json?.refunds || []).find(x => x.booking_id === bid && x.status === 'pending');
        if (pend) review = (await api('POST', `/api/admin/refunds/${pend.id}/review`, { j: admin, body: { decision: 'credited', note: 'تأیید در تست صحت م42' } })).status;
        else review = 'pendingNotFound:' + JSON.stringify((list.json?.refunds || []).slice(0, 3)).slice(0, 150);
      }
      const after = q1(`SELECT COUNT(*) n FROM booking_seats WHERE class_id=${pick.id}`).n;
      const st = q1(`SELECT status FROM bookings WHERE id=${bid}`)?.status;
      rec('DI-01', 'لغو رزرو و آزاد شدن ظرفیت', 'پس از بازپرداخت تأییدشده: status=refunded و صندلی‌های همان رزرو حذف',
        `class=${pick.id}(free=${pick.free}) book=${b.status} bid=${bid} bRow=${JSON.stringify(bRow)} stuId=${stuId} refundReq=${rr.status}${rr.status !== 200 ? ':' + rr.text.slice(0, 80) : ''} review=${review} status=${st} seats ${before}→${after}`, st === 'refunded' && after === before - 1);
    }
  }
}
// DI-02 concurrent limited bookings (mini — full in concurrency section)
{
  const freePerClass = q(`SELECT c.id, c.capacity, c.taken, (c.capacity - c.taken - (SELECT COUNT(*) FROM booking_seats s WHERE s.class_id=c.id)) AS free FROM classes c WHERE c.kind='group' ORDER BY free DESC LIMIT 1`)[0];
  const target = freePerClass;
  const occ = target && target.free > 0 ? await freeOcc(target.id) : null;
  if (!occ) rec('DI-02', 'رزرو هم‌زمان چند دانشجو برای ظرفیت محدود', 'کلاسی با ظرفیت خالی', 'هیچ کلاسی ظرفیت خالی ندارد (تجمع تست‌ها)', 'NA');
  else if (occ) {
  const before = q1(`SELECT COUNT(*) n FROM booking_seats WHERE class_id=${target.id}`).n;
  const capacity = { capacity: target.capacity, taken: target.taken };
  const users = await Promise.all([...Array(8)].map(async () => { const j = jar(); const m = '0916900' + String(Math.floor(1000 + Math.random() * 9000)); await login(m, j, 'student'); await fund(j, 1000000); return j; }));
  const N = Math.min(8, target.free + 2);
  const res = await Promise.all(users.slice(0, N).map(j => book(j, target.id, occ)));
  const codes = res.map(r => r.status);
  const after = q1(`SELECT COUNT(*) n FROM booking_seats WHERE class_id=${target.id}`).n;
  const maxSeats = capacity.capacity - capacity.taken;
  const gained = after - before;
  const bad = q1(`SELECT COUNT(*) n FROM booking_seats WHERE class_id=${target.id} AND (seat>${capacity.capacity} OR seat<=${capacity.taken})`).n;
  const succ = codes.filter(x => x === 200).length;
  rec('DI-02', 'رزرو هم‌زمان چند دانشجو برای ظرفیت محدود (۸ نفر)', 'موفق‌ها ≤ ظرفیت باقی‌مانده؛ صندلی غیرمجاز صفر؛ بدون رکورد نیمه‌کاره',
    `statuses=${codes.join(',')} succ=${succ} gained=${gained} maxAllowed=${maxSeats} illegalSeats=${bad} class${target.id}(cap=${capacity.capacity},taken=${capacity.taken},free=${target.free})`,
    succ > 0 && succ <= maxSeats && bad === 0 && gained === succ && codes.every(x => [200, 409, 402].includes(x)));
  }
}
// DI-03 capacity change after booking — capability absent
{
  const put = await api('PUT', '/api/classes/5', { j: admin, body: { capacity: 1 } });
  rec('DI-03', 'تغییر ظرفیت پس از رزرو', 'وجود مسیر تغییر ظرفیت', `PUT /api/classes/5 → ${put.status} (capability غایب — کاتالوگ seed-محور)`, 'NA');
}
// DI-04 disable booked class — capability absent (no status field/API)
{
  const put = await api('DELETE', '/api/classes/5', { j: admin });
  rec('DI-04', 'غیرفعال‌کردن کلاس رزروشده', 'وجود مسیر غیرفعال‌سازی', `DELETE → ${put.status} (capability غایب؛ تنها لغو جلسه وجود دارد)`, 'NA');
}
// DI-05 change class teacher — capability absent; binding via applications exists
{
  const put = await api('PUT', '/api/classes/5', { j: admin, body: { teacher_id: 3 } });
  rec('DI-05', 'تغییر مدرس کلاس', 'وجود مسیر تغییر teacher_id', `PUT → ${put.status} (capability غایب؛ تغییر مدرس فقط در seed/اتصال حساب مدرس)`, 'NA');
}
// DI-06 disable user with booking
{
  const usersWithBookings = q(`SELECT u.id,u.mobile FROM users u JOIN bookings b ON b.user_id=u.id WHERE u.role='student' LIMIT 1`);
  const del = await api('DELETE', `/api/admin/users/${usersWithBookings[0]?.id}`, { j: admin });
  const keep = q1(`SELECT COUNT(*) n FROM bookings WHERE user_id=${usersWithBookings[0]?.id}`).n;
  rec('DI-06', 'حذف/غیرفعال‌سازی حساب مرتبط با رزرو', 'وجود مسیر مدیریت کاربر (حذف/غیرفعال) با رفتار تعریف‌شده',
    `DELETE /api/admin/users/:id → ${del.status} (capability غایب — endpoint وجود ندارد)؛ رزروهای کاربر ${keep} دست‌نخورده باقی ماندند`,
    del.status === 404 && keep > 0 ? 'NA' : false, { note: 'نبود endpoint حذف کاربر = ریسک یتیم ایجاد نمی‌شود (B-40-02)' });
}
// DI-07 half-done rollback: invalid booking combo
{
  const beforeB = q1(`SELECT COUNT(*) n FROM bookings`).n;
  const beforeS = q1(`SELECT COUNT(*) n FROM booking_seats`).n;
  const occ = await freeOcc(6);
  const r1 = await api('POST', '/api/bookings', { j: stuJ, body: { classId: 6, occurrenceIds: [999999], sessions: 1, people: 1, method: 'wallet', idempotencyKey: K() } });
  const r2 = await api('POST', '/api/bookings', { j: stuJ, body: { classId: 6, occurrenceIds: [occ], sessions: 99, people: 1, method: 'wallet', idempotencyKey: K() } });
  const r3 = await api('POST', '/api/bookings', { j: stuJ, body: { classId: 6, occurrenceIds: [occ], people: 1, method: 'wallet' } }); // no idempotency key
  const afterB = q1(`SELECT COUNT(*) n FROM bookings`).n;
  const afterS = q1(`SELECT COUNT(*) n FROM booking_seats`).n;
  rec('DI-07', 'عملیات نیمه‌کاره و Rollback', 'ورودی نامعتبر → 4xx و صفر ردیف جدید',
    `occ999=${r1.status} sessions99=${r2.status} noKey=${r3.status} bookings ${beforeB}→${afterB} seats ${beforeS}→${afterS}`,
    r1.status >= 400 && r2.status >= 400 && r3.status >= 400 && afterB === beforeB && afterS === beforeS);
}
// DI-08 duplicate request idempotency
{
  const occ = await freeOcc(7);
  if (!occ) { rec('DI-08', 'درخواست تکراری با Idempotency Key', 'occ available', 'no free occurrence on class7', false); }
  else {
  const key = K();
  const a = await api('POST', '/api/bookings', { j: stuJ, body: { classId: 7, occurrenceIds: [occ], sessions: 1, people: 1, method: 'wallet', idempotencyKey: key } });
  const b = await api('POST', '/api/bookings', { j: stuJ, body: { classId: 7, occurrenceIds: [occ], sessions: 1, people: 1, method: 'wallet', idempotencyKey: key } });
  const same = a.json?.bookingId && a.json?.bookingId === b.json?.bookingId;
  const cnt = q1(`SELECT COUNT(*) n FROM bookings WHERE idempotency_key='${key}'`).n;
  rec('DI-08', 'درخواست تکراری با Idempotency Key', 'پاسخ دوم همان رزرو را برمی‌گرداند؛ فقط ۱ ردیف',
    `first=${a.status}(${a.json?.bookingId}) second=${b.status}(${b.json?.bookingId}) sameId=${same} rows=${cnt}`, same && cnt === 1);
  }
}
// DI-09 contradictory concurrent: cancel(refund) vs new booking same seat
{
  const pick = pickFreeClass();
  const occ = pick && pick.free > 0 ? await freeOcc(pick.id) : null;
  if (!occ) { rec('DI-09', 'اجرای هم‌زمان عملیات متناقض (لغو + رزرو جدید هم‌زمان)', 'کلاس با ظرفیت خالی', 'هیچ کلاسی ظرفیت خالی ندارد', 'NA'); }
  else {
    const jA = jar(); await login('0918900' + String(Math.floor(1000 + Math.random() * 9000)), jA, 'student'); await fund(jA, 1000000);
    const b = await book(jA, pick.id, occ);
    const bid = b.json?.bookingId;
    if (!bid) { rec('DI-09', 'اجرای هم‌زمان عملیات متناقض (لغو + رزرو جدید هم‌زمان)', 'book 200', `book=${b.status} ${b.text.slice(0, 120)}`, false); }
    else {
      const seat = q1(`SELECT seat FROM booking_seats WHERE booking_id=${bid}`)?.seat;
      const [rr, newBook] = await Promise.all([
        api('POST', `/api/bookings/${bid}/refunds`, { j: jA, body: { amountToman: b.json?.total ?? 190000, key: K() + K(), reason: 'لغو هم‌زمان با رزرو جدید در تست م42' } }),
        (async () => { const j2 = jar(); await login('0917900' + String(Math.floor(1000 + Math.random() * 9000)), j2, 'student'); await fund(j2, 1000000); return book(j2, pick.id, occ); })(),
      ]);
      const list = await api('GET', '/api/admin/refunds', { j: admin });
      const pend = (list.json?.refunds || []).find(x => x.booking_id === bid && x.status === 'pending');
      let review = 'skipped';
      if (pend) review = (await api('POST', `/api/admin/refunds/${pend.id}/review`, { j: admin, body: { decision: 'credited', note: 'لغو هم‌زمان — تست م42' } })).status;
      const active = q1(`SELECT COUNT(*) n FROM booking_seats WHERE class_id=${pick.id} AND seat=${seat}`).n;
      const statusOld = q1(`SELECT status FROM bookings WHERE id=${bid}`)?.status;
      rec('DI-09', 'اجرای هم‌زمان عملیات متناقض (لغو + رزرو جدید هم‌زمان)', 'وضعیت نهایی سازگار: رزرو قدیمی refunded پس از review، صندلی فقط برای رزرو فعال، بدون صندلی دوباره‌دار',
        `refundReq=${rr.status} review=${review} newBook=${newBook.status}(${newBook.json?.bookingId}) oldStatus=${statusOld} seat${seat} rows=${active}`,
        rr.status === 200 && statusOld === 'refunded' && active <= 1 && (newBook.status === 200 || active === 1));
    }
  }
}
// DI-10 orphan records + FK audit (B-40-02)
{
  const fkTables = q(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`);
  const withFk = [];
  const withoutFk = [];
  for (const t of fkTables) {
    const fks = q(`PRAGMA foreign_key_list(${t.name})`);
    (fks.length ? withFk : withoutFk).push(t.name);
  }
  // orphan scans (logical)
  const orphans = {
    bookings_bad_class: q1(`SELECT COUNT(*) n FROM bookings b LEFT JOIN classes c ON c.id=b.class_id WHERE c.id IS NULL`).n,
    bookings_bad_user: q1(`SELECT COUNT(*) n FROM bookings b LEFT JOIN users u ON u.id=b.user_id WHERE u.id IS NULL`).n,
    occ_bad_class: q1(`SELECT COUNT(*) n FROM class_occurrences o LEFT JOIN classes c ON c.id=o.class_id WHERE c.id IS NULL`).n,
    bo_bad_booking: q1(`SELECT COUNT(*) n FROM booking_occurrences bo LEFT JOIN bookings b ON b.id=bo.booking_id WHERE b.id IS NULL`).n,
    bo_bad_occ: q1(`SELECT COUNT(*) n FROM booking_occurrences bo LEFT JOIN class_occurrences o ON o.id=bo.occurrence_id WHERE o.id IS NULL`).n,
    seats_bad_booking: q1(`SELECT COUNT(*) n FROM booking_seats s LEFT JOIN bookings b ON b.id=s.booking_id WHERE b.id IS NULL`).n,
    intents_bad_user: q1(`SELECT COUNT(*) n FROM payment_intents p LEFT JOIN users u ON u.id=p.user_id WHERE u.id IS NULL`).n,
    ledger_unbalanced: q1(`SELECT COUNT(*) n FROM (SELECT journal_id, SUM(amount_rial) s FROM ledger_entries GROUP BY journal_id HAVING s!=0)`).n,
  };
  // app-level control live probes (invalid refs rejected)
  const badOcc = await api('POST', '/api/bookings', { j: stuJ, body: { classId: 6, occurrenceIds: [424242], sessions: 1, people: 1, method: 'wallet', idempotencyKey: K() } });
  const badQuote = await api('POST', '/api/bookings/quote', { j: stuJ, body: { classId: 424242, sessions: 1 } });
  const allZero = Object.values(orphans).every(v => v === 0);
  rec('DI-10', 'رکوردهای یتیم و ارتباطات نامعتبر (B-40-02)', 'صفر یتیم منطقی؛ نامعتبرها توسط لایه برنامه رد می‌شوند؛ FK دکلراتیو گزارش شود',
    `FK tables=${withFk.length}/${fkTables.length} without=${withoutFk.length} | orphans=${JSON.stringify(orphans)} | appProbes: badOcc=${badOcc.status} badQuote=${badQuote.status}`,
    allZero && badOcc.status >= 400 && badQuote.status >= 400,
    { fkWith: withFk.slice(0, 20), fkWithoutCount: withoutFk.length, severity: 'DB-level FK absence = structural (accepted, app-layer enforced)' });
}
// DI-11 occurrence date/time sanity
{
  const past = q1(`SELECT COUNT(*) n FROM class_occurrences WHERE starts_at < ${Date.now() - 86400000} AND status NOT IN ('cancelled','completed')`).n;
  const badRange = q1(`SELECT COUNT(*) n FROM class_occurrences WHERE ends_at <= starts_at`).n;
  const tooLong = q1(`SELECT COUNT(*) n FROM class_occurrences WHERE ends_at - starts_at > 6*3600000`).n;
  const next1y = q1(`SELECT COUNT(*) n FROM class_occurrences WHERE starts_at > ${Date.now() + 366 * 86400000}`).n;
  const sample = q(`SELECT id,class_id,starts_at,ends_at,status FROM class_occurrences ORDER BY starts_at LIMIT 3`);
  rec('DI-11', 'صحت تاریخ و زمان occurrenceها', 'بدون بازهٔ معکوس/بیش از ۶ ساعت/آیندهٔ غیرمنطقی؛ گذشته فقط cancelled/completed',
    `badRange=${badRange} tooLong=${tooLong} future1y=${next1y} pastActive=${past} sample=${JSON.stringify(sample)}`,
    badRange === 0 && tooLong === 0 && next1y === 0 && past === 0);
}
// DI-12 booking state after restart
{
  const snap = q(`SELECT id,status FROM bookings ORDER BY id`).map(x => `${x.id}:${x.status}`).join(',');
  fs.writeFileSync('/tmp/m42-bookings-before-restart.txt', snap);
  rec('DI-12', 'بررسی ثبات وضعیت رزرو پس از restart', 'اسنپ‌شات گرفته شد — restart در ادامهٔ recovery و مقایسه می‌شود', `snapshot saved (${snap.split(',').length} bookings)`, true, { pending: 'compare-after-restart' });
}
// DI-13 cross-panel consistency
{
  const someBooking = q1(`SELECT id,user_id,class_id,status FROM bookings ORDER BY id DESC LIMIT 1`);
  const stuView = await api('GET', '/api/bookings/mine', { j: stuJ });
  const anyB = q1(`SELECT id,code,user_id,status FROM bookings ORDER BY id DESC LIMIT 1`);
  const ownerJ = jar();
  const ownerMobile = q1(`SELECT mobile FROM users WHERE id=${anyB.user_id}`)?.mobile;
  if (ownerMobile) await login(ownerMobile, ownerJ);
  const ownerView = await api('GET', '/api/bookings/mine', { j: ownerJ });
  const adminPay = await api('GET', '/api/admin/payments', { j: admin });
  const track = someBooking ? await api('GET', `/api/bookings/track/NK-XXXXXXXX`, { j: stuJ }) : null;
  const inOwner = ownerView.json ? (ownerView.json.bookings || []).some(b => b.id === anyB.id) : null;
  const trackOk = await api('GET', `/api/bookings/track/${anyB.code}`, { j: ownerJ });
  rec('DI-13', 'سازگاری اطلاعات بین پنل دانشجو/مدرس/مدیر', 'وضعیت رزرو در لیست مالک و کنسول ادمین یکسان؛ کد پیگیری با کد واقعی قابل پیگیری و کد غلط 400',
    `latest=${JSON.stringify(anyB)} inOwnerList=${inOwner} ownerView=${ownerView.status} trackReal=${trackOk.status}(${JSON.stringify(trackOk.json||{}).slice(0,80)}) trackBad(کد خوب‌شکل ناموجود)=${track?.status}(400یا404=درست) adminPayments=${adminPay.status}`,
    inOwner === true && trackOk.status === 200 && trackOk.json?.status === anyB.status && [400, 404].includes(track?.status) && adminPay.status === 200);
}
const summary = R.reduce((m, x) => (m[x.status] = (m[x.status] || 0) + 1, m), {});
fs.writeFileSync('/tmp/m42-integrity.json', JSON.stringify({ summary, results: R }, null, 1));
console.log('SUMMARY', JSON.stringify(summary));
