// M42 — Concurrency & races (test DB 8002)
import { api, login, jar, K } from './lib.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const BASE = 'http://127.0.0.1:8001'; // placeholder, overridden by env
const B = process.env.M42_BASE || BASE;
const DB = process.env.M42_DI_DB || '/tmp/m42-di-data/nimkat.db';
const R = [];
const rec = (id, title, expected, actual, ok, extra = {}) => {
  const status = ok === 'NA' ? 'NOT APPLICABLE' : ok ? 'PASS' : 'FAIL';
  R.push({ id, title, expected, actual: String(actual).slice(0, 600), status, commit: 'af36cf9', at: new Date().toISOString(), ...extra });
  console.log(`${status}\t${id}\t${title}`);
};
const q = (sql) => JSON.parse(execFileSync('node', ['-e', `const db=require('better-sqlite3')(${JSON.stringify(DB)},{readonly:true});console.log(JSON.stringify(db.prepare(${JSON.stringify(sql)}).all()))`], { cwd: '/home/user/nimkat/backend' }).toString());
const q1 = (sql) => q(sql)[0];
const api2 = (m, p, o = {}) => api(m, p, { ...o, base: B });

async function fund(j, toman = 1000000) {
  const c = await api2('POST', '/api/wallet/charge', { j, body: { amount: toman, idempotencyKey: K() } });
  if (c.status !== 200) return false;
  await api2('GET', `/api/payments/callback/${c.json.payment.id}?Status=OK&Authority=${encodeURIComponent(c.json.payment.authority)}`, { j });
  return true;
}
const rndMob = (p) => p + String(Math.floor(1000 + Math.random() * 9000));
async function newUser(prefix = '0916900') {
  for (let attempt = 0; attempt < 3; attempt++) {
    const j = jar(); const m = rndMob(prefix);
    const l = await login(m, j, 'student');
    if (l.ok) { await fund(j, 1000000); return { j, m, id: l.user.id }; }
    await new Promise(r => setTimeout(r, 400 * (attempt + 1)));
  }
  throw new Error('login fail after retries');
}

// CN-01: 50 concurrent bookings, capacity < requests
{
  const cls = q(`SELECT c.id, c.capacity, c.taken, (c.capacity - c.taken - (SELECT COUNT(*) FROM booking_seats s WHERE s.class_id=c.id)) AS free FROM classes c WHERE c.kind='group' ORDER BY free DESC LIMIT 1`)[0];
  const s = await api2('GET', `/api/classes/${cls.id}/schedule`);
  const occ = (s.json?.occurrences || []).filter(o => o.starts_at > Date.now())[0]?.id;
  const N = 50;
  const t0 = Date.now();
  const users = await Promise.all([...Array(N)].map(() => newUser()));
  const tSetup = Date.now() - t0;
  const results = await Promise.all(users.map(u => api2('POST', '/api/bookings', { j: u.j, body: { classId: cls.id, occurrenceIds: [occ], sessions: 1, people: 1, method: 'wallet', idempotencyKey: K() } })));
  const ms = results.map(r => r.ms);
  const codes = results.reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {});
  const succIds = results.filter(r => r.status === 200).map(r => r.json.bookingId);
  const seats = q(`SELECT seat, booking_id FROM booking_seats WHERE class_id=${cls.id}`);
  const illegal = seats.filter(x => x.seat > cls.capacity || x.seat <= cls.taken).length;
  const dupPerUser = q1(`SELECT COUNT(*) n FROM (SELECT user_id FROM bookings WHERE class_id=${cls.id} GROUP BY user_id HAVING COUNT(*)>1)`).n;
  const unbalanced = q1(`SELECT COUNT(*) n FROM (SELECT journal_id, SUM(amount_rial) s FROM ledger_entries GROUP BY journal_id HAVING s!=0)`).n;
  const succ = codes[200] || 0;
  ms.sort((a, b) => a - b);
  const p95 = ms[Math.min(ms.length - 1, Math.floor(ms.length * 0.95))] || 0;
  rec('CN-01', `۵۰ رزرو هم‌زمان روی کلاس ${cls.id} (ظرفیت باقی‌مانده ${cls.free})`,
    'موفق‌ها ≤ ظرفیت باقی‌مانده؛ صفر صندلی غیرمجاز؛ صفر رزرو تکراری هر کاربر؛ دفتر نامتوازن صفر؛ بدون 5xx',
    `codes=${JSON.stringify(codes)} succ=${succ} freeWas=${cls.free} seatsNow=${seats.length} illegal=${illegal} dupUsers=${dupPerUser} unbalanced=${unbalanced} p95=${p95}ms setup=${tSetup}ms`,
    succ > 0 && succ <= cls.free + 0 && illegal === 0 && dupPerUser === 0 && unbalanced === 0 && !codes[500] && (codes[409] || 0) + succ === N - (codes[402] || 0) - (codes[400] || 0),
    { latencies: { p95, max: ms[ms.length - 1] } });
}
// CN-02: concurrent admin ops — double config edit (optimistic lock), double occurrence create
{
  const admin = (await login('09120000000', jar())).j;
  const cfg = (await api2('GET', '/api/admin/club', { j: admin })).json?.config;
  const v = cfg?.version;
  const [a, b] = await Promise.all([
    api2('PUT', '/api/admin/club/config', { j: admin, body: { version: v, config: { ...cfg, budgetToman: (cfg?.budgetToman || 2000000) + 5 } } }),
    api2('PUT', '/api/admin/club/config', { j: admin, body: { version: v, config: { ...cfg, budgetToman: (cfg?.budgetToman || 2000000) + 10 } } }),
  ]);
  const codes = [a.status, b.status].sort().join(',');
  // pick a day with no existing occurrence of class6 (≥60d out, avoid prior runs)
  const sched = (await api2('GET', '/api/classes/6/schedule', { j: admin })).json?.occurrences || [];
  const busy = new Set(sched.map(o => new Date(o.starts_at).toISOString().slice(0, 10)));
  let day = null;
  for (let off = 60; off < 100 && !day; off++) {
    const d = new Date(Date.now() + off * 86400000);
    const key = d.toISOString().slice(0, 10);
    if (!busy.has(key)) { d.setHours(10, 0, 0, 0); day = d.getTime(); }
  }
  const [o1, o2] = await Promise.all([
    api2('POST', '/api/admin/teaching/occurrences', { j: admin, body: { classId: 6, startsAt: day, endsAt: day + 5400000 } }),
    api2('POST', '/api/admin/teaching/occurrences', { j: admin, body: { classId: 6, startsAt: day, endsAt: day + 5400000 } }),
  ]);
  rec('CN-02', 'دو ویرایش هم‌زمان ادمین (قفل نسخه) + ایجاد جلسه هم‌زمان',
    'قفل خوش‌بینانه: دقیقاً یکی 200 و دیگری 409؛ ایجاد جلسه: هر دو قابل قبول (رفتار checkSlot) با پاسخ قابل‌فهم',
    `club PUT v=${v}: ${codes} (200+409=درست) | occurrences day=${new Date(day).toISOString().slice(0,10)}: ${o1.status},${o2.status} ids=${o1.json?.id},${o2.json?.id}`,
    (codes === '200,409') && [200, 409, 422].includes(o1.status) && [200, 409, 422].includes(o2.status),
    { note: 'اگر occurrences هر دو 200 شد = overlap چک فقط برای مدرس/کلاس است — در DI-11 ثبت' });
}
// CN-03: concurrent duplicate idempotency (same key ×5)
{
  const u = await newUser('0919900');
  const cls = q(`SELECT c.id, (c.capacity - c.taken - (SELECT COUNT(*) FROM booking_seats s WHERE s.class_id=c.id)) AS free FROM classes c WHERE c.kind='group' ORDER BY free DESC LIMIT 1`)[0];
  const s = await api2('GET', `/api/classes/${cls.id}/schedule`);
  const occ = (s.json?.occurrences || []).filter(o => o.starts_at > Date.now())[0]?.id;
  const key = K();
  const rs = await Promise.all([...Array(5)].map(() => api2('POST', '/api/bookings', { j: u.j, body: { classId: cls.id, occurrenceIds: [occ], sessions: 1, people: 1, method: 'wallet', idempotencyKey: key } })));
  const ids = [...new Set(rs.map(r => r.json?.bookingId).filter(Boolean))];
  const rows = q1(`SELECT COUNT(*) n FROM bookings WHERE idempotency_key='${key}'`).n;
  rec('CN-03', '۵ درخواست هم‌زمان با یک Idempotency Key', 'فقط ۱ رزرو؛ همه پاسخ همان شناسه یا 409 منطقی',
    `codes=${rs.map(r => r.status).join(',')} uniqueIds=${ids.length} rows=${rows}`, ids.length === 1 && rows === 1);
}
// CN-04: concurrent logins same account (10 parallel OTP verify flows)
{
  const mob = rndMob('0912800');
  const J = jar();
  await login(mob, J, 'student'); // create account
  const reqs = await Promise.all([...Array(10)].map(() => api2('POST', '/api/auth/otp/request', { j: jar(), body: { mobile: mob } })));
  const codes1 = reqs.reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {});
  const dev = reqs.find(r => r.json?.devCode)?.json.devCode;
  const verifies = await Promise.all([...Array(10)].map(() => api2('POST', '/api/auth/otp/verify', { j: jar(), body: { mobile: mob, code: dev, role: 'student' } })));
  const codes2 = verifies.reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {});
  const sessions = q1(`SELECT COUNT(*) n FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE u.mobile='${mob}' AND s.revoked_at IS NULL`).n;
  rec('CN-04', 'ورود هم‌زمان ۱۰ درخواست OTP/verify روی یک حساب', 'بدون 5xx؛ رفتار قابل‌پیش‌بینی (موفقیت یا محدودیت 429/400)؛ نشست‌ها قابل شمارش',
    `request=${JSON.stringify(codes1)} verify=${JSON.stringify(codes2)} activeSessions=${sessions}`, !codes1[500] && !codes2[500] && Object.keys(codes2).every(c => +c < 500));
}
// CN-05: page loads + API bursts
{
  const FE = 'http://127.0.0.1:5173';
  const pages = ['/', '/classes', '/classes/1', '/blog', '/faq'];
  const t0 = Date.now();
  const pr = await Promise.all([...Array(20)].map((_, i) => fetch(FE + pages[i % pages.length], { signal: AbortSignal.timeout(15000) }).then(r => r.status).catch(() => 0)));
  const ar = await Promise.all([...Array(50)].map((_, i) => api2('GET', ['/api/health', '/api/blog', '/api/promotions/home'][i % 3]).then(r => r.status).catch(() => 0)));
  const wall = Date.now() - t0;
  const all = [...pr, ...ar];
  const e5 = all.filter(x => x >= 500).length;
  const ok = all.filter(x => x >= 200 && x < 400).length;
  rec('CN-05', 'بارگذاری هم‌زمان صفحات (۲۰) + API (۵۰)', 'صفر 5xx؛ اکثراً 2xx/3xx؛ زمان دیوار معقول',
    `wall=${wall}ms ok=${ok}/70 e5xx=${e5} pages=${JSON.stringify(pr)} api=${JSON.stringify(ar)}`, e5 === 0 && ok >= 60);
}
const summary = R.reduce((m, x) => (m[x.status] = (m[x.status] || 0) + 1, m), {});
fs.writeFileSync('/tmp/m42-concurrency.json', JSON.stringify({ summary, results: R }, null, 1));
console.log('SUMMARY', JSON.stringify(summary));
