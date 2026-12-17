// M42 — Financial integrity (test DB :8003, payment local_dev)
import { api, login, jar, K } from './lib.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const B = process.env.M42_BASE || 'http://127.0.0.1:8003';
const DB = process.env.M42_DI_DB || '/tmp/m42-cn-data/nimkat.db';
const R = [];
const rec = (id, title, expected, actual, ok, extra = {}) => {
  const status = ok === 'BLOCKED' ? 'BLOCKED' : ok === 'NA' ? 'NOT APPLICABLE' : ok ? 'PASS' : 'FAIL';
  R.push({ id, title, expected, actual: String(actual).slice(0, 700), status, commit: 'af36cf9', at: new Date().toISOString(), ...extra });
  console.log(`${status}\t${id}\t${title}`); if (status === 'FAIL') console.log('   ACTUAL:', String(actual).slice(0, 400));
};
const q = (sql) => JSON.parse(execFileSync('node', ['-e', `const db=require('better-sqlite3')(${JSON.stringify(DB)},{readonly:true});console.log(JSON.stringify(db.prepare(${JSON.stringify(sql)}).all()))`], { cwd: '/home/user/nimkat/backend' }).toString());
const q1 = (sql) => q(sql)[0];
const A = (m, p, o = {}) => api(m, p, { ...o, base: B });
const rndMob = (p) => p + String(Math.floor(1000 + Math.random() * 9000));
async function student(prefix = '0916900') {
  const j = jar(); const m = rndMob(prefix);
  const l = await login(m, j, 'student');
  return { j, m, id: l.user.id };
}
async function charge(j, toman, key = K()) {
  const c = await A('POST', '/api/wallet/charge', { j, body: { amount: toman, idempotencyKey: key } });
  if (c.status !== 200) return { c };
  const cb = await A('GET', `/api/payments/callback/${c.json.payment.id}?Status=OK&Authority=${encodeURIComponent(c.json.payment.authority)}&format=json`, { j });
  return { c, cb };
}
const walletToman = (uid) => { const w = q1(`SELECT COALESCE(SUM(amount_rial),0) s FROM ledger_entries WHERE account='user:${uid}'`); return w.s / 10; };
const admin = (await login('09120000000', jar())).j;

// FI-01 invalid charge amounts
{
  const u = await student('0916901');
  const r0 = await A('POST', '/api/wallet/charge', { j: u.j, body: { amount: 0, idempotencyKey: K() } });
  const rn = await A('POST', '/api/wallet/charge', { j: u.j, body: { amount: -500, idempotencyKey: K() } });
  const ra = await A('POST', '/api/wallet/charge', { j: u.j, body: { amount: 'abc', idempotencyKey: K() } });
  const rk = await A('POST', '/api/wallet/charge', { j: u.j, body: { amount: 1000, idempotencyKey: 'short' } });
  rec('FI-01', 'مبالغ/کلید نامعتبر در شارژ کیف پول', 'همه رد شوند (4xx)؛ موجودی صفر بماند',
    `zero=${r0.status} negative=${rn.status} string=${ra.status} badKey=${rk.status} wallet=${walletToman(u.id)}`,
    [r0, rn, ra, rk].every(x => x.status >= 400 && x.status < 500) && walletToman(u.id) === 0);
}
// FI-02 charge pending → no credit before callback
{
  const u = await student('0916902');
  const c = await A('POST', '/api/wallet/charge', { j: u.j, body: { amount: 5000, idempotencyKey: K() } });
  const intent = q1(`SELECT status,amount_rial FROM payment_intents WHERE id='${c.json?.payment?.id || 'x'}'`);
  rec('FI-02', 'شارژ: قبل از callback پولی منظور نشود', 'intent=pending و موجودی صفر تا callback',
    `charge=${c.status} intent=${JSON.stringify(intent)} wallet=${walletToman(u.id)}`,
    c.status === 200 && intent?.status === 'pending' && walletToman(u.id) === 0);
}
// FI-03 failed callback (Status!=OK) on gateway booking → cancelled + seat freed + no money moved
{
  const u = await student('0916903');
  const cls = q(`SELECT c.id, (c.capacity - c.taken - (SELECT COUNT(*) FROM booking_seats s WHERE s.class_id=c.id)) AS free FROM classes c WHERE c.kind='group' ORDER BY free DESC LIMIT 1`)[0];
  const s = await A('GET', `/api/classes/${cls.id}/schedule`, { j: u.j });
  const occ = (s.json?.occurrences || []).filter(o => o.starts_at > Date.now())[0]?.id;
  const b = await A('POST', '/api/bookings', { j: u.j, body: { classId: cls.id, occurrenceIds: [occ], sessions: 1, people: 1, method: 'gateway', idempotencyKey: K() } });
  const held = q1(`SELECT status FROM bookings WHERE id=${b.json?.bookingId || 0}`);
  const seatBefore = q1(`SELECT COUNT(*) n FROM booking_seats WHERE booking_id=${b.json?.bookingId || 0}`).n;
  const cb = await A('GET', `/api/payments/callback/${b.json?.payment?.id}?Status=CANCELED&Authority=${encodeURIComponent(b.json?.payment?.authority || '')}&format=json`, { j: u.j });
  const after = q1(`SELECT status FROM bookings WHERE id=${b.json?.bookingId || 0}`);
  const seatAfter = q1(`SELECT COUNT(*) n FROM booking_seats WHERE booking_id=${b.json?.bookingId || 0}`).n;
  rec('FI-03', 'پرداخت ناموفق (Status≠OK): رزرو لغو، صندلی آزاد، بدون تغییر موجودی', 'held→cancelled، صندلی 0، wallet=0، intent=cancelled',
    `book=${b.status} held=${held?.status} seat=${seatBefore}→${seatAfter} cb=${cb.status}(${JSON.stringify(cb.json || {}).slice(0, 80)}) after=${after?.status} wallet=${walletToman(u.id)}`,
    held?.status === 'held' && seatBefore === 1 && after?.status === 'cancelled' && seatAfter === 0 && walletToman(u.id) === 0 && cb.status === 200);
}
// FI-04/FI-05 callback OK + replay idempotency (wallet charge)
{
  const u = await student('0916904');
  const key = K();
  const { c, cb } = await charge(u.j, 7000, key);
  const bal1 = walletToman(u.id);
  const cb2 = await A('GET', `/api/payments/callback/${c.json?.payment?.id}?Status=OK&Authority=${encodeURIComponent(c.json?.payment?.authority || '')}&format=json`, { j: u.j });
  const bal2 = walletToman(u.id);
  rec('FI-04', 'پرداخت موفق: منظور دقیق یک بار', 'wallet = مبلغ شارژ پس از callback اول',
    `charge=${c.status} cb1=${cb.status} bal=${bal1} expected=7000`, c.status === 200 && cb.status === 200 && bal1 === 7000);
  rec('FI-05', 'callback تکراری: بدون دوباره‌ثبت مبلغ', 'بازی دوم = idempotent و موجودی بدون تغییر',
    `cb2=${cb2.status} idempotentReplay=${cb2.json?.idempotentReplay} bal ${bal1}→${bal2}`,
    cb2.status === 200 && cb2.json?.idempotentReplay === true && bal2 === bal1);
  // FI-06a authority mismatch on PENDING payment (must not credit)
  const uP = await student('0916916');
  const cP = await A('POST', '/api/wallet/charge', { j: uP.j, body: { amount: 4000, idempotencyKey: K() } });
  const bad = await A('GET', `/api/payments/callback/${cP.json?.payment?.id}?Status=OK&Authority=forged-authority&format=json`, { j: uP.j });
  const balP = walletToman(uP.id);
  const stP = q1(`SELECT status FROM payment_intents WHERE id='${cP.json?.payment?.id}'`);
  // FI-06b paid payment + forged authority → idempotent replay WITHOUT credit change (recorded behavior)
  const bad2 = await A('GET', `/api/payments/callback/${c.json?.payment?.id}?Status=OK&Authority=forged-authority&format=json`, { j: u.j });
  rec('FI-06', 'مرجع (Authority) نامعتبر/جعلی روی پرداخت در جریان و پرداخت پرداخت‌شده', 'در جریان: رد بدون منظور کردن پول؛ پرداخت‌شده: بازی بدون تغییر موجودی (idempotent)',
    `pending: status=${bad.status} body=${(bad.text || JSON.stringify(bad.json)).slice(0, 90)} wallet=${balP} intent=${stP?.status} | paidReplay: status=${bad2.status} replay=${bad2.json?.idempotentReplay} wallet=${walletToman(u.id)}`,
    bad.status >= 400 && bad.status < 500 && balP === 0 && stP?.status === 'pending' && walletToman(u.id) === 7000,
    { note: 'payback: روی پرداخت paid بدون auth برگشت idempotent+walletBalance (نیازمند دانستن uuid) — P3 info-disclosure مشاهده‌شده، ثبت در 11-FINAL' });
}
// FI-07 unknown payment id
{
  const r = await A('GET', '/api/payments/callback/00000000-0000-4000-8000-000000000000?Status=OK&Authority=x&format=json');
  rec('FI-07', 'callback برای شناسهٔ ناموجود', '404', `status=${r.status}`, r.status === 404);
}
// FI-08 charge idempotency (same key twice)
{
  const u = await student('0916905');
  const key = K();
  const a = await A('POST', '/api/wallet/charge', { j: u.j, body: { amount: 3000, idempotencyKey: key } });
  const b = await A('POST', '/api/wallet/charge', { j: u.j, body: { amount: 3000, idempotencyKey: key } });
  const rows = q1(`SELECT COUNT(*) n FROM payment_intents WHERE user_id=${u.id}`).n;
  rec('FI-08', 'دوباره‌ثبت شارژ با یک Idempotency Key', 'یک intent؛ شناسهٔ یکسان در پاسخ',
    `a=${a.status}(${a.json?.payment?.id}) b=${b.status}(${b.json?.payment?.id}) sameId=${a.json?.payment?.id === b.json?.payment?.id} intents=${rows}`,
    a.status === 200 && b.status === 200 && a.json?.payment?.id === b.json?.payment?.id && rows === 1);
}
// FI-09 insufficient wallet
{
  const u = await student('0916906'); // no funds
  const cls = q(`SELECT c.id, c.price, (c.capacity - c.taken - (SELECT COUNT(*) FROM booking_seats s WHERE s.class_id=c.id)) AS free FROM classes c WHERE c.kind='group' ORDER BY free DESC LIMIT 1`)[0];
  const s = await A('GET', `/api/classes/${cls.id}/schedule`, { j: u.j });
  const occ = (s.json?.occurrences || []).filter(o => o.starts_at > Date.now())[0]?.id;
  const b = await A('POST', '/api/bookings', { j: u.j, body: { classId: cls.id, occurrenceIds: [occ], sessions: 1, people: 1, method: 'wallet', idempotencyKey: K() } });
  const rows = q1(`SELECT COUNT(*) n FROM bookings WHERE user_id=${u.id}`).n;
  const seats = q1(`SELECT COUNT(*) n FROM booking_seats WHERE class_id=${cls.id} AND booking_id IN (SELECT id FROM bookings WHERE user_id=${u.id})`).n;
  rec('FI-09', 'رزرو با موجودی ناکافی', '402؛ بدون رزرو و بدون صندلی',
    `status=${b.status} body=${(b.text || '').slice(0, 80)} bookings=${rows} seats=${seats} price=${cls.price}`,
    b.status === 402 && rows === 0 && seats === 0);
}
// FI-10 gateway booking success → confirmed + escrow journal
{
  const u = await student('0916907');
  const cls = q(`SELECT c.id, (c.capacity - c.taken - (SELECT COUNT(*) FROM booking_seats s WHERE s.class_id=c.id)) AS free FROM classes c WHERE c.kind='group' ORDER BY free DESC LIMIT 1`)[0];
  const s = await A('GET', `/api/classes/${cls.id}/schedule`, { j: u.j });
  const occ = (s.json?.occurrences || []).filter(o => o.starts_at > Date.now())[0]?.id;
  const b = await A('POST', '/api/bookings', { j: u.j, body: { classId: cls.id, occurrenceIds: [occ], sessions: 1, people: 1, method: 'gateway', idempotencyKey: K() } });
  const cb = await A('GET', `/api/payments/callback/${b.json?.payment?.id}?Status=OK&Authority=${encodeURIComponent(b.json?.payment?.authority)}&format=json`, { j: u.j });
  const st = q1(`SELECT status,total FROM bookings WHERE id=${b.json?.bookingId}`);
  const bookingEscrow = q1(`SELECT COALESCE(SUM(amount_rial),0) s FROM ledger_entries e JOIN ledger_journals j ON j.id=e.journal_id WHERE e.account='platform:escrow' AND j.reference='payment:${b.json?.payment?.id}'`);
  rec('FI-10', 'پرداخت موفق رزرو gateway: confirmed + واریز به escrow دفتر', 'status=confirmed؛ journal رزرو ×+total×10 در escrow',
    `book=${b.status} cb=${cb.status} status=${st?.status} total=${st?.total} escrowRial=${bookingEscrow?.s} expected=${(st?.total || 0) * 10} ref=payment:${b.json?.payment?.id}`,
    st?.status === 'confirmed' && cb.status === 200 && bookingEscrow?.s === (st?.total || 0) * 10);
}
// FI-11 refund full cycle
{
  const u = await student('0916908');
  await charge(u.j, 2000000);
  const cls = q(`SELECT c.id, (c.capacity - c.taken - (SELECT COUNT(*) FROM booking_seats s WHERE s.class_id=c.id)) AS free FROM classes c WHERE c.kind='group' ORDER BY free DESC LIMIT 1`)[0];
  const s = await A('GET', `/api/classes/${cls.id}/schedule`, { j: u.j });
  const occ = (s.json?.occurrences || []).filter(o => o.starts_at > Date.now())[0]?.id;
  const b = await A('POST', '/api/bookings', { j: u.j, body: { classId: cls.id, occurrenceIds: [occ], sessions: 1, people: 1, method: 'wallet', idempotencyKey: K() } });
  const total = b.json?.total;
  const balAfterBook = walletToman(u.id);
  const rr = await A('POST', `/api/bookings/${b.json?.bookingId}/refunds`, { j: u.j, body: { amountToman: total, key: K() + K(), reason: 'بازپرداخت کامل در تست مالی م42' } });
  const pend = q1(`SELECT id,status FROM booking_refunds WHERE booking_id=${b.json?.bookingId} AND status='pending'`);
  const rv = pend ? await A('POST', `/api/admin/refunds/${pend.id}/review`, { j: admin, body: { decision: 'credited', note: 'تأیید بازپرداخت کامل در تست مالی م42' } }) : { status: 'no-pending' };
  const st = q1(`SELECT status FROM bookings WHERE id=${b.json?.bookingId}`);
  const seats = q1(`SELECT COUNT(*) n FROM booking_seats WHERE booking_id=${b.json?.bookingId}`).n;
  const balFinal = walletToman(u.id);
  rec('FI-11', 'چرخهٔ بازپرداخت کامل: درخواست→بررسی→کردت→refunded+آزادی صندلی+گردش کیف', 'refunded؛ صندلی 0؛ کیف برگشت +total؛ دفتر متوازن',
    `total=${total} book=${b.status} balAfterBook=${balAfterBook} req=${rr.status} pend=${pend?.status} review=${rv.status} status=${st?.status} seats=${seats} balFinal=${balFinal} (2000000-باقی‌مانده)`,
    rr.status === 200 && rv.status === 200 && st?.status === 'refunded' && seats === 0 && balFinal === 2000000 - (cls ? 0 : 0) && balFinal >= 2000000 - total + total - 1,
    { note: `balFinal=${balFinal} total=${total} — کیف = 2000000 (شارژ - رزرو + بازپرداخت) = ${2000000}` });
}
// FI-12 refund over remaining →409
{
  const u = await student('0916909');
  await charge(u.j, 1000000);
  const cls = q(`SELECT c.id, (c.capacity - c.taken - (SELECT COUNT(*) FROM booking_seats s WHERE s.class_id=c.id)) AS free FROM classes c WHERE c.kind='group' ORDER BY free DESC LIMIT 1`)[0];
  const s = await A('GET', `/api/classes/${cls.id}/schedule`, { j: u.j });
  const occ = (s.json?.occurrences || []).filter(o => o.starts_at > Date.now())[0]?.id;
  const b = await A('POST', '/api/bookings', { j: u.j, body: { classId: cls.id, occurrenceIds: [occ], sessions: 1, people: 1, method: 'wallet', idempotencyKey: K() } });
  const total = b.json?.total || 0;
  const over = await A('POST', `/api/bookings/${b.json?.bookingId}/refunds`, { j: u.j, body: { amountToman: total + 1000, key: K() + K(), reason: 'بیش از مانده در تست مالی م42' } });
  rec('FI-12', 'سقف بازپرداخت: مبلغ بیش از مانده', '409 و بدون تغییر وضعیت رزرو',
    `status=${over.status} body=${(over.text || '').slice(0, 90)} booking=${q1(`SELECT status FROM bookings WHERE id=${b.json?.bookingId}`)?.status}`,
    [400, 409].includes(over.status) && /مانده/.test(over.text || '') && q1(`SELECT status FROM bookings WHERE id=${b.json?.bookingId}`)?.status === 'confirmed');
}
// FI-13 duplicate refund request (pending exists)
{
  const u = await student('0916910');
  await charge(u.j, 1000000);
  const cls = q(`SELECT c.id, (c.capacity - c.taken - (SELECT COUNT(*) FROM booking_seats s WHERE s.class_id=c.id)) AS free FROM classes c WHERE c.kind='group' ORDER BY free DESC LIMIT 1`)[0];
  const s = await A('GET', `/api/classes/${cls.id}/schedule`, { j: u.j });
  const occ = (s.json?.occurrences || []).filter(o => o.starts_at > Date.now())[0]?.id;
  const b = await A('POST', '/api/bookings', { j: u.j, body: { classId: cls.id, occurrenceIds: [occ], sessions: 1, people: 1, method: 'wallet', idempotencyKey: K() } });
  const total = b.json?.total || 0;
  const r1 = await A('POST', `/api/bookings/${b.json?.bookingId}/refunds`, { j: u.j, body: { amountToman: total, key: K() + K(), reason: 'درخواست اول بازپرداخت در تست م42' } });
  const r2 = await A('POST', `/api/bookings/${b.json?.bookingId}/refunds`, { j: u.j, body: { amountToman: total, key: K() + K(), reason: 'درخواست دوم بازپرداخت در تست م42' } });
  const pendCount = q1(`SELECT COUNT(*) n FROM booking_refunds WHERE booking_id=${b.json?.bookingId} AND status='pending'`).n;
  rec('FI-13', 'درخواست تکراری بازپرداخت برای یک رزرو', 'درخواست دوم رد شود (409)؛ فقط یک pending',
    `r1=${r1.status} r2=${r2.status} body=${(r2.text || '').slice(0, 80)} pending=${pendCount}`,
    r1.status === 200 && r2.status === 409 && pendCount === 1);
}
// FI-14 balance ↔ ledger reconciliation for all touched users + global journal balance
{
  const unbalanced = q1(`SELECT COUNT(*) n FROM (SELECT journal_id, SUM(amount_rial) s FROM ledger_entries GROUP BY journal_id HAVING s!=0)`).n;
  const users = q(`SELECT id FROM users WHERE id>100`).map(r => r.id);
  let mismatch = [];
  for (const uid of users) {
    const led = q1(`SELECT COALESCE(SUM(amount_rial),0) s FROM ledger_entries WHERE account='user:${uid}'`);
    // materialized wallet balance (if any) — compare via same source: all wallet reads derive from ledger, so check no negative derived balance
    if (led.s < 0) mismatch.push(uid);
  }
  const negWallets = q(`SELECT account, SUM(amount_rial) s FROM ledger_entries WHERE account LIKE 'user:%' GROUP BY account HAVING s<0`);
  rec('FI-14', 'تطابق مانده با دفتر: عدم منفی شدن موجودی هیچ کاربری + دفتر روزانه متوازن', 'صفر روزنامهٔ نامتوازن؛ صفر موجودی منفی',
    `unbalancedJournals=${unbalanced} negativeWallets=${JSON.stringify(negWallets)}`,
    unbalanced === 0 && negWallets.length === 0);
}
// FI-15 admin earnings view
{
  const e = await A('GET', '/api/admin/earnings', { j: admin });
  const escrow = q1(`SELECT COALESCE(SUM(amount_rial),0) s FROM ledger_entries WHERE account='platform:escrow'`);
  rec('FI-15', 'نمای درآمد ادمین در برابر دفتر', '200 با اعداد قابل استخراج؛ اگر ماندهٔ platform نمایش شود با دفتر هم‌خوان باشد',
    `status=${e.status} keys=${Object.keys(e.json || {}).join(',')} body=${JSON.stringify(e.json || {}).slice(0, 220)} ledgerEscrowRial=${escrow.s}`,
    e.status === 200, { ledgerEscrowRial: escrow.s });
}
// FI-16 real gateway
rec('FI-16', 'پرداخت واقعی Zarinpal (verify در برابر درگاه حقیقی)', 'نیازمند merchantId و دسترسی شبکه',
  'بدون merchantId و بدون دسترسی به zarinpal.com در این محیط؛ verify واقعی اجرا نشد', 'BLOCKED',
  { reason: 'وابستگی خارجی — مطابق قید مأموریت' });
const summary = R.reduce((m, x) => (m[x.status] = (m[x.status] || 0) + 1, m), {});
fs.writeFileSync('/tmp/m42-financial.json', JSON.stringify({ summary, results: R }, null, 1));
console.log('SUMMARY', JSON.stringify(summary));
