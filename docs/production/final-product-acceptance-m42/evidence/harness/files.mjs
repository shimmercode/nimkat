// M42 — Files & media
import { api, login, jar, K } from './lib.mjs';
import fs from 'node:fs';
const B = process.env.M42_BASE || 'http://127.0.0.1:8003';
const R = [];
const rec = (id, title, expected, actual, ok, extra = {}) => {
  const status = ok === 'NA' ? 'NOT APPLICABLE' : ok === 'BLOCKED' ? 'BLOCKED' : ok ? 'PASS' : 'FAIL';
  R.push({ id, title, expected, actual: String(actual).slice(0, 700), status, commit: 'af36cf9', at: new Date().toISOString(), ...extra });
  console.log(`${status}\t${id}\t${title}`); if (status === 'FAIL') console.log('   ACTUAL:', String(actual).slice(0, 400));
};
const A = (m, p, o = {}) => api(m, p, { ...o, base: B });
const rndMob = (p) => p + String(Math.floor(1000 + Math.random() * 9000));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const admin = (await login('09120000000', jar())).j;
const teacher = jar(); await login('09120000102', teacher, 'teacher');
const stu = jar(); await login(rndMob('0916900'), stu, 'student');

async function postMaterial(occ, body, fileName, contentType = 'application/octet-stream') {
  const h = { 'content-type': contentType, cookie: Object.entries(teacher.cookies).map(([k, v]) => `${k}=${v}`).join('; ') };
  if (teacher.cookies.nk_csrf) h['x-csrf-token'] = teacher.cookies.nk_csrf;
  if (fileName !== undefined) h['x-file-name'] = encodeURIComponent(fileName);
  const r = await fetch(`${B}/api/materials/${occ}`, { method: 'POST', headers: h, body });
  return { status: r.status, text: (await r.text()).slice(0, 200) };
}
// occurrence of class6 (teacher's)
const sched = (await A('GET', '/api/classes/6/schedule', { j: teacher })).json;
const occ = (sched?.occurrences || [])[0]?.id;

// F-01 valid upload without ClamAV → fail-closed 503 (scan itself = BLOCKED)
if (occ) {
  const ok1 = await postMaterial(occ, PNG, 'جزوه-آزمایشی.png');
  rec('F-01', 'آپلود جزوه معتبر بدون سرویس ClamAV', 'fail-closed: 503 با پیام قابل‌فهم فارسی؛ بدون ذخیرهٔ فایل؛ (خودِ اسکن = BLOCKED)',
    `status=${ok1.status} body=${ok1.text}`, ok1.status === 503 && /اسکن|دسترسی/.test(ok1.text), { scanItself: 'BLOCKED — clamav غیرفعال' });
  const bad = await postMaterial(occ, Buffer.from('<html><script>alert(1)</script></html>'), 'evil.png', 'application/octet-stream');
  const badType = await postMaterial(occ, Buffer.from('<html>x</html>'), 'evil.html', 'text/html');
  rec('F-02', 'رد محتوای جعلی (محتوای HTML با نام/نوع ظاهری مجاز)', 'magic bytes → 415؛ content-type غیرمجاز هم رد شود؛ ذخیره نشود',
    `htmlBytes=${bad.status}(${bad.text.slice(0, 90)}) wrongContentType=${badType.status}`,
    bad.status === 415 && badType.status >= 400, { note: 'content-type=text/html به 413 با پیام «خالی یا بزرگ» می‌خورد — پیام برای عدم تطابق نوع کمی گمراه‌کننده (P3)' });
  const trav = await postMaterial(occ, PNG, '../../../etc/passwd.png');
  const trav2 = await postMaterial(occ, PNG, '..\\..\\windows\\system32\\evil.png');
  rec('F-03', 'نام فایل مخرب (path traversal با / و \\)', '400 و عدم پذیرش نام؛ هیچ فایلی ذخیره نشود',
    `slash=${trav.status}(${trav.text.slice(0, 80)}) backslash=${trav2.status}(${trav2.text.slice(0, 80)})`,
    trav.status === 400 && trav2.status === 400);
  const ctrl = await postMaterial(occ, PNG, 'ok\x00.png');
  const long = await postMaterial(occ, PNG, 'x'.repeat(121) + '.png');
  rec('F-04', 'نام نامعتبر: کاراکتر کنترلی و طول بیش از ۱۲۰', '400 برای هر دو',
    `ctrl=${ctrl.status} long=${long.status}`, ctrl.status === 400 && long.status === 400);
  const big = Buffer.concat([PNG, Buffer.alloc(600 * 1024, 7)]);
  const over = await postMaterial(occ, big, 'بزرگ.png');
  rec('F-05', 'حجم بیش از سقف ۵۱۲KB', '413 و عدم ذخیره',
    `status=${over.status} body=${over.text.slice(0, 120)}`, over.status === 413);
  // authz
  const sh = { 'content-type': 'application/octet-stream', cookie: Object.entries(stu.cookies).map(([k, v]) => `${k}=${v}`).join('; '), 'x-file-name': encodeURIComponent('x.png') };
  if (stu.cookies.nk_csrf) sh['x-csrf-token'] = stu.cookies.nk_csrf;
  const asStudent = await fetch(`${B}/api/materials/${occ}`, { method: 'POST', headers: sh, body: PNG });
  const wrongOcc = await postMaterial(999999, PNG, 'x.png');
  rec('F-06', 'کنترل دسترسی آپلود: دانشجو 403؛ جلسهٔ نامتعلق 404', 'هر دو رد شوند',
    `student=${asStudent.status} wrongOcc=${wrongOcc.status}`, asStudent.status === 403 && wrongOcc.status === 404);
  // scoping of list endpoints
  const listStu = await A('GET', `/api/materials?occurrenceId=${occ}`, { j: stu });
  const sessStu = await A('GET', '/api/materials/sessions', { j: stu });
  const bookedStu = listStu.status === 404 && Array.isArray(sessStu.json?.sessions);
  rec('F-07', 'محدودهٔ دید دانشجوی بدون رزرو: فهرست جلسه/جزوه', '404 برای جلسهٔ بدون رزرو؛ sessions فقط جلسات رزروشده (اینجا خالی)',
    `materialsList=${listStu.status}(${(listStu.json || {}).error || ''}) sessions=${sessStu.status} count=${sessStu.json?.sessions?.length}`,
    bookedStu && (sessStu.json?.sessions || []).length === 0);
} else {
  rec('F-01', 'آپلود جزوه', 'occurrence', 'no occurrence for class6', false);
}
// F-08 editor media (admin) — no ClamAV on this route
{
  const h = { 'content-type': 'image/png', cookie: Object.entries(admin.cookies).map(([k, v]) => `${k}=${v}`).join('; ') };
  if (admin.cookies.nk_csrf) h['x-csrf-token'] = admin.cookies.nk_csrf;
  const up = await fetch(`${B}/api/editor/media`, { method: 'POST', headers: h, body: PNG });
  const upJ = up.status < 300 ? await up.json().catch(() => ({})) : {};
  const id = upJ.id || upJ.media?.id;
  const get = id ? await fetch(`${B}/api/editor/media/${id}`) : { status: 'skip', headers: new Headers() };
  const wrong = await fetch(`${B}/api/editor/media/00000000-0000-4000-8000-000000000000`);
  const htmlUp = await fetch(`${B}/api/editor/media`, { method: 'POST', headers: { ...h, 'content-type': 'text/html' }, body: '<html>x</html>' });
  const del = id ? await A('DELETE', `/api/editor/media/${id}`, { j: admin }) : { status: 'skip' };
  const stuList = await A('GET', '/api/editor/media', { j: stu });
  rec('F-08', 'رسانهٔ ویرایشگر: آپلود PNG معتبر، سرویس‌دهی عمومی با nosniff، رد HTML، حذف، دید دانشجو',
    'آپلود 2xx؛ GET با هدر nosniff؛ شناسهٔ نادرست 404؛ HTML → 4xx؛ حذف مسیر ندارد (404/405)؛ دانشجو 403',
    `up=${up.status} id=${id} get=${get.status} nosniff=${get.headers.get?.('x-content-type-options')} wrong=${wrong.status} htmlUp=${htmlUp.status} del=${del.status} stuList=${stuList.status}`,
    up.status < 300 && get.status === 200 && get.headers.get?.('x-content-type-options') === 'nosniff' && wrong.status === 404 && htmlUp.status >= 400 && [404, 405].includes(del.status) && stuList.status === 403);
}
// F-09 download path — blocked by ClamAV (no material can exist)
rec('F-09', 'دانلود جزوه با هدرهای attachment/nosniff/CSP و مجوز مالک', 'تست رفتار دانلود',
    'بدون ClamAV هیچ جزوه‌ای قابل ایجاد نیست (F-01=503)؛ رکوردی برای دانلود وجود ندارد → مسیر مسدود', 'BLOCKED',
    { reason: 'وابستگی ClamAV؛ کد GET /api/materials/:id/download بازبینی شد: auth + allowed() + attachment + nosniff + CSP sandbox' });
const summary = R.reduce((m, x) => (m[x.status] = (m[x.status] || 0) + 1, m), {});
fs.writeFileSync('/tmp/m42-files.json', JSON.stringify({ summary, results: R }, null, 1));
console.log('SUMMARY', JSON.stringify(summary));
