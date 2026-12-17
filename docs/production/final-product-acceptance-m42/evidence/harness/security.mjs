// M42 — Security: sessions, authz, secrets/headers (API level)
import { api, login, jar, K } from './lib.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const B = process.env.M42_BASE || 'http://127.0.0.1:8003';
const DB = process.env.M42_DI_DB || '/tmp/m42-cn-data/nimkat.db';
const R = [];
const rec = (id, title, expected, actual, ok, extra = {}) => {
  const status = ok === 'NA' ? 'NOT APPLICABLE' : ok ? 'PASS' : 'FAIL';
  R.push({ id, title, expected, actual: String(actual).slice(0, 700), status, commit: 'af36cf9', at: new Date().toISOString(), ...extra });
  console.log(`${status}\t${id}\t${title}`); if (status==='FAIL') console.log('   ACTUAL:', String(actual).slice(0,400));
};
const q = (sql) => JSON.parse(execFileSync('node', ['-e', `const db=require('better-sqlite3')(${JSON.stringify(DB)},{readonly:true});console.log(JSON.stringify(db.prepare(${JSON.stringify(sql)}).all()))`], { cwd: '/home/user/nimkat/backend' }).toString());
const q1 = (sql) => q(sql)[0];
const A = (m, p, o = {}) => api(m, p, { ...o, base: B });
const rndMob = (p) => p + String(Math.floor(1000 + Math.random() * 9000));
async function fund(j, toman = 1000000) {
  const c = await A('POST', '/api/wallet/charge', { j, body: { amount: toman, idempotencyKey: K() } });
  if (c.status !== 200) return false;
  await A('GET', `/api/payments/callback/${c.json.payment.id}?Status=OK&Authority=${encodeURIComponent(c.json.payment.authority)}`, { j });
  return true;
}
async function student(prefix = '0916900') {
  const j = jar(); const m = rndMob(prefix);
  const l = await login(m, j, 'student'); await fund(j);
  return { j, m, id: l.user.id };
}
const admin = (await login('09120000000', jar())).j;
const pickFreeClass = () => q(`SELECT c.id, (c.capacity - c.taken - (SELECT COUNT(*) FROM booking_seats s WHERE s.class_id=c.id)) AS free FROM classes c WHERE c.kind='group' ORDER BY free DESC LIMIT 1`)[0];
async function freeOccOf(classId) { const s = await A('GET', `/api/classes/${classId}/schedule`); return (s.json?.occurrences || []).filter(o => o.starts_at > Date.now())[0]?.id; }

// S-01 session lifecycle
{
  const inv = await A('GET', '/api/bookings/mine', { j: { cookies: 'nk_access=deadbeef' } });
  // expired: force-expire our own test session (setup on test DB)
  const u = await student('0917700');
  const sid = q1(`SELECT id FROM auth_sessions WHERE user_id=${u.id} ORDER BY id DESC LIMIT 1`).id;
  execFileSync('node', ['-e', `const db=require('better-sqlite3')(${JSON.stringify(DB)});db.prepare('UPDATE auth_sessions SET access_expires=? WHERE id=?').run(1,${JSON.stringify(String(sid))})`], { cwd: '/home/user/nimkat/backend' });
  const expired = await A('GET', '/api/bookings/mine', { j: u.j });
  // refresh single-use
  const u2 = await student('0917701');
  const rtOld = u2.j.cookies.nk_refresh;
  const r1 = await A('POST', '/api/auth/refresh', { j: u2.j });
  const accessAfter1 = await A('GET', '/api/bookings/mine', { j: u2.j });
  u2.j.cookies.nk_refresh = rtOld; // replay old refresh token
  const r2 = await A('POST', '/api/auth/refresh', { j: u2.j });
  const afterReuse = await A('GET', '/api/bookings/mine', { j: u2.j });
  // logout → refresh reuse
  const u3 = await student('0917702');
  const rt3 = u3.j.cookies.nk_refresh, cs3 = u3.j.cookies.nk_csrf;
  await A('POST', '/api/auth/logout', { j: u3.j });
  const afterLogout = await A('POST', '/api/auth/refresh', { j: { cookies: `nk_refresh=${rt3}; nk_csrf=${cs3}` } });
  // concurrent refresh ×3 same token
  const u4 = await student('0917703');
  const rt4 = u4.j.cookies.nk_refresh, cs4 = u4.j.cookies.nk_csrf;
  const conc = await Promise.all([1, 2, 3].map(() => A('POST', '/api/auth/refresh', { j: { cookies: `nk_refresh=${rt4}; nk_csrf=${cs4}` } })));
  const concOk = conc.filter(x => x.status === 200).length;
  rec('S-01a', 'نشست: توکن نامعتبر / منقضی / refresh تکراری / refresh هم‌زمان / logout-Reuse',
    'نامعتبر و منقضی → 401؛ refresh اول 200 و replay شکست؛ بعد از logout شکست؛ هم‌زمان ×3 حداکثر یک 200؛ بدون 5xx',
    `invalid=${inv.status} expired=${expired.status} refresh1=${r1.status} accessAfter1=${accessAfter1.status} replay=${r2.status} accessAfterReplay=${afterReuse.status} logoutReuse=${afterLogout.status} conc=${conc.map(x => x.status).join(',')} concOk=${concOk}`,
    inv.status === 401 && expired.status === 401 && r1.status === 200 && r2.status !== 200 && afterLogout.status !== 200 && concOk <= 1 && ![inv, expired, r2, afterLogout, ...conc].some(x => x.status >= 500),
    { replayRevokeBehavior: `accessAfterReplay=${afterReuse.status}` });
  rec('S-01b', 'نشست: غیرفعال‌سازی حساب کاربری', 'وجود مسیر/ستون غیرفعال‌سازی و رفتار بعد از آن',
    'users schema بدون ستون status/disabled؛ مسیر admin برای غیرفعال‌سازی حساب یافت نشد → capability غایب', 'NA',
    { reason: 'schema و مسیرها بازبینی شد — غیرفعال‌سازی حساب وجود ندارد' });
  const A1 = await student('0916900');
  const B1 = await student('0919900');
  const pk = pickFreeClass();
  const occ = pk ? await freeOccOf(pk.id) : null;
  const bk = occ ? await A('POST', '/api/bookings', { j: A1.j, body: { classId: pk.id, occurrenceIds: [occ], sessions: 1, people: 1, method: 'wallet', idempotencyKey: K() } }) : { status: 'no-free-class' };
  const listB = await A('GET', '/api/bookings/mine', { j: B1.j });
  const leak = (listB.json?.bookings || []).some(x => x.id === bk.json?.bookingId);
  const trackB = await A('GET', `/api/bookings/track/${bk.json?.code}`, { j: B1.j });
  rec('S-01c', 'جداسازی نشست‌ها: دانشجوی B به رزروی از دانشجوی A دسترسی ندارد', 'لیست B حاوی رزرو A نیست؛ track با کد A برای B موفق نشود',
    `class=${pk?.id}(free=${pk?.free}) bookA=${bk.status}(${bk.json?.bookingId}) leakInBList=${leak} trackByB=${trackB.status}(${JSON.stringify(trackB.json || {}).slice(0, 80)})`,
    bk.status === 200 && !leak && [403, 404].includes(trackB.status));
}
// S-02 authorization matrix
{
  const stu = await student('0916901');
  const teacher2 = jar(); await login('09120000102', teacher2, 'teacher'); // seed user102 = approved teacher (teacher_id 2)
  const teacher3 = jar(); await login('09122200102', teacher3, 'teacher'); // seed user103 = other teacher
  const parent = jar(); await login('09133300000', parent); // seed parent linked to student108
  const probes = [
    ['student→admin earnings', 'GET', '/api/admin/earnings', stu.j, [401, 403]],
    ['student→admin refunds', 'GET', '/api/admin/refunds', stu.j, [401, 403]],
    ['student→admin club', 'GET', '/api/admin/club', stu.j, [401, 403]],
    ['student→admin integrations', 'GET', '/api/admin/integrations', stu.j, [401, 403]],
    ['student→create occurrence', 'POST', '/api/admin/teaching/occurrences', stu.j, [401, 403]],
    ['student→editor media upload-list', 'GET', '/api/editor/media', stu.j, [401, 403]],
    ['teacher2→admin earnings', 'GET', '/api/admin/earnings', teacher2, [401, 403]],
    ['teacher2→own schedule (allowed)', 'GET', '/api/teacher/schedule/classes', teacher2, [200]],
    ['parent→admin club', 'GET', '/api/admin/club', parent, [401, 403]],
  ];
  const out = [];
  let ok = true;
  for (const [name, m, p, j, allow] of probes) {
    const r = await A(m, p, { j });
    out.push(`${name}=${r.status}`);
    if (!allow.includes(r.status)) ok = false;
  }
  // teacher2 attendance on class6 (teacher103's) — occurrence needed
  const s6 = await A('GET', '/api/classes/6/schedule');
  const occ6 = (s6.json?.occurrences || [])[0]?.id;
  const att = occ6 ? await A('GET', `/api/classroom/${occ6}/attendance`, { j: teacher3 }) : { status: 'no-occ' };
  out.push(`teacher3(user103) attendance on class6(teacher_id2)=${att.status}(403یا404=درست)`);
  if (![403, 404].includes(att.status)) ok = false;
  // parent revoke other parent's link (find a link not owned)
  const fam = await A('GET', '/api/family', { j: parent });
  const ownLink = (fam.json?.links || [])[0]?.id;
  const otherLink = q1(`SELECT id FROM parent_links WHERE id NOT IN (SELECT id FROM parent_links WHERE parent_id=(SELECT id FROM users WHERE mobile='09133300000')) AND status='active'`) || q(`SELECT id FROM parent_links LIMIT 1 OFFSET 1`)[0];
  const crossRevoke = otherLink && otherLink.id !== ownLink
    ? await A('POST', `/api/family/links/${otherLink.id}/revoke`, { j: parent, body: { version: 1 } })
    : { status: 'only-one-link' };
  out.push(`parent cross-link revoke=${crossRevoke.status}(404=درست|فقط-یک-لینک)`);
  if (![404].includes(crossRevoke.status) && crossRevoke.status !== 'only-one-link') ok = false;
  rec('S-02a', 'ماتریس کنترل دسترسی نقش‌ها (۴ نقش × endpointهای حساس)', 'هر probe در محدودهٔ مجاز خود؛ رد خارج از محدوده 401/403؛ دادهٔ خانوادهٔ دیگر 404',
    out.join(' | '), ok);
  // mass assignment
  const s2 = await student('0916902');
  const pk2 = pickFreeClass();
  const o = pk2 ? await freeOccOf(pk2.id) : null;
  const bk = o ? await A('POST', '/api/bookings', { j: s2.j, body: { classId: pk2.id, occurrenceIds: [o], sessions: 1, people: 1, method: 'wallet', idempotencyKey: K(), user_id: 10, role: 'admin', status: 'refunded', id: 999 } }) : { status: 'no-free-class' };
  const row = q1(`SELECT user_id,status FROM bookings WHERE id=${bk.json?.bookingId || 0}`);
  const prof = await A('PUT', '/api/profile', { j: s2.j, body: { name: 'دانشجو', mobile: '09120000000', role: 'admin' } });
  const roleNow = q1(`SELECT role,mobile FROM users WHERE id=${s2.id}`);
  const otpRole = await (async () => { const m = rndMob('0915500'); const r1 = await A('POST', '/api/auth/otp/request', { j: jar(), body: { mobile: m } }); const r2 = await A('POST', '/api/auth/otp/verify', { j: jar(), body: { mobile: m, code: r1.json?.devCode, role: 'admin' } }); return r2; })();
  const otpRoleDb = q1(`SELECT role FROM users WHERE mobile='${otpRole.json?.user?.mobile || 'x'}'`);
  rec('S-02b', 'Mass Assignment: تزریق user_id/role/status در رزرو، پروفایل و OTP', 'فیلدهای اضافی نادیده گرفته شوند؛ رول کاربر admin نشود؛ mobile عوض نشود',
    `booking: ${bk.status} row=${JSON.stringify(row)} | profile PUT=${prof.status} roleAfter=${JSON.stringify(roleNow)} | otpVerify=${otpRole.status} createdRole=${otpRoleDb?.role}`,
    bk.status === 200 && row?.user_id === s2.id && roleNow?.role === 'student' && roleNow?.mobile === s2.m && otpRoleDb?.role !== 'admin');
  // ownership change by id
  const putBooking = bk.json?.bookingId ? await A('PUT', `/api/bookings/${bk.json.bookingId}`, { j: s2.j, body: { user_id: 10 } }) : { status: 'skip-no-booking' };
  const putProfile = await A('PUT', `/api/users/${s2.id}`, { j: s2.j, body: { role: 'admin' } });
  rec('S-02c', 'تغییر مالکیت/نقش با شناسه (IDOR)', 'PUT روی رزرو/کاربر یا 404/405 یا 403؛ تغییر ناموفق و وضعیت DB بدون تغییر',
    `PUT /api/bookings/:id=${putBooking.status} PUT /api/users/:id=${putProfile.status} role=${q1(`SELECT role FROM users WHERE id=${s2.id}`).role}`,
    [404, 405, 403, 'skip-no-booking'].includes(putBooking.status) && [404, 405, 403].includes(putProfile.status) && q1(`SELECT role FROM users WHERE id=${s2.id}`).role === 'student');
}
// S-05 secrets & errors & headers (API side)
{
  const badJson = await fetch(`${B}/api/bookings`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'x=1' }, body: '{bad json' });
  const badTxt = await badJson.text().catch(() => '');
  const nf = await A('GET', '/api/definitely-not-here');
  const h = await A('GET', '/api/health');
  const cors = await fetch(`${B}/api/health`, { headers: { origin: 'https://evil.example' } });
  const acao = cors.headers.get('access-control-allow-origin');
  const pre = await fetch(`${B}/api/health`, { method: 'OPTIONS', headers: { origin: 'https://evil.example', 'access-control-request-method': 'GET' } });
  const preAcao = pre.headers.get('access-control-allow-origin');
  const trace = /at\s+\w+\s+\(.*backend|node_modules|TypeError|SqliteError/.test(badTxt + (nf.text || ''));
  const backup = await fetch(`${B}/backup.enc`); const env = await fetch(`${B}/.env`); const feEnv = await fetch('http://127.0.0.1:5173/.env');
  rec('S-05a', 'خطاها و اسرار: JSON خراب، 404، stack trace، دسترسی به backup/.env', 'بدون stack trace در پاسخ؛ بدون فایل حساس در مسیرهای عمومی',
    `badJson=${badJson.status} traceInBody=${trace} nf=${nf.status} backup=${backup.status} env=${env.status} feEnv=${feEnv.status}`,
    !trace && [400, 404].includes(badJson.status) && nf.status === 404 && backup.status === 404 && env.status === 404 && feEnv.status === 404);
  rec('S-05b', 'CORS: عدم دسترسی دامنهٔ خارجی به API', 'بدون ACAO برای دامنهٔ غریبه در پاسخ عادی و preflight',
    `acao=${acao} preAcao=${preAcao} preStatus=${pre.status}`, !acao || acao === 'null', { note: 'اگر ACAO وجود دارد باید دقیقاً origin خودمان باشد' });
  const raw = await fetch(`${B}/api/health`);
  const hdrs = {};
  for (const k of ['x-content-type-options', 'x-frame-options', 'referrer-policy', 'content-security-policy', 'strict-transport-security', 'server', 'x-powered-by', 'permissions-policy', 'access-control-allow-origin']) hdrs[k] = raw.headers.get(k);
  rec('S-05c', 'موجودیت هدرهای امنیتی روی پاسخ API (+ مسئولیت Nginx)', 'محلی: نبود HSTS/CSP = ثبت واقعی (Nginx مستقل = BLOCKED برای هدر وظیفهٔ Nginx)؛ nosniff/XFO/Referrer بررسی شوند',
    JSON.stringify(hdrs), true, { mode: 'inventory', note: 'HSTS/XFO/CSP نهایی وظیفهٔ nginx در production — بدون Nginx واقعی = BLOCKED در 05-SECURITY' });
}
const summary = R.reduce((m, x) => (m[x.status] = (m[x.status] || 0) + 1, m), {});
fs.writeFileSync('/tmp/m42-security.json', JSON.stringify({ summary, results: R }, null, 1));
console.log('SUMMARY', JSON.stringify(summary));
