// M42 — XSS 4 levels in real browser (FE :5173 → API :8000)
const FE = 'http://127.0.0.1:5173';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/home/user/nimkat/frontend/package.json');
const { chromium } = require('playwright');
const exe = process.env.CHROMIUM_EXECUTABLE_PATH || '/tmp/chromium';
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const R = [];
let alerted = false;
page.on('dialog', async d => { alerted = true; await d.dismiss().catch(() => {}); });
page.on('pageerror', e => { if (/xss/i.test(String(e))) alerted = true; });
const rec = (id, title, expected, actual, ok, extra = {}) => {
  const status = ok === 'NOT APPLICABLE' ? 'NOT APPLICABLE' : ok ? 'PASS' : 'FAIL';
  R.push({ id, title, expected, actual: String(actual).slice(0, 700), status, commit: 'af36cf9', at: new Date().toISOString(), ...extra });
  console.log(`${status}\t${id}\t${title}`); if (status === 'FAIL') console.log('   ACTUAL:', actual);
};
const PAYLOAD = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';
// 1) Stored: profile name via API then render in /profile and admin list
const api = async (m, p, o = {}) => {
  const h = { 'content-type': 'application/json' };
  if (o.cookie) h.cookie = o.cookie;
  if (o.csrf) h['x-csrf-token'] = o.csrf;
  const r = await fetch('http://127.0.0.1:8000' + p, { method: m, headers: h, body: o.body ? JSON.stringify(o.body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null), set: r.headers.getSetCookie?.() || [] };
};
// create student via OTP (dev) and capture cookies for browser injection
const mob = '0916' + String(Math.floor(1000000 + Math.random() * 8999999)); // 11 digits
let cookie = '';
let csrf = '';
let r = await api('POST', '/api/auth/otp/request', { body: { mobile: mob } });
r = await api('POST', '/api/auth/otp/verify', { body: { mobile: mob, code: r.json.devCode, role: 'student' } });
const stuCookies = [];
for (const c of r.set) {
  const [kv] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1);
  if (k === 'nk_csrf') csrf = v;
  cookie += `${k}=${v}; `;
  const path = k === 'nk_access' ? '/api' : k === 'nk_refresh' ? '/api/auth' : '/';
  stuCookies.push({ name: k, value: v, domain: '127.0.0.1', path, secure: true, sameSite: 'None', httpOnly: k !== 'nk_csrf' });
}
const putRes = await api('PUT', '/api/profile', { cookie, csrf, body: { name: PAYLOAD } });
const profGet = await api('GET', '/api/profile', { cookie });
const storedRaw = profGet.json?.profile?.fields?.name ?? profGet.json?.profile?.name ?? profGet.json?.name;
// inject session into browser and visit profile page
await ctx.addCookies(stuCookies);
await page.goto(FE + '/profile', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1500);
const xssFlag1 = await page.evaluate(() => window.__xss || 0);
const nameShown = await page.evaluate(() => document.body.innerText.includes('onerror') || document.body.innerText.includes('<img'));
const profileHtmlHasImgTag = await page.evaluate(() => !!document.querySelector('img[src="x"]'));
rec('XSS-01', 'Stored XSS: نام پروفایل مخرب در صفحهٔ پروفایل خود کاربر', 'PUT موفق و ذخیرهٔ payload در API؛ بدون اجرا در مرورگر (flag=0)؛ نمایش متنی نه تگ',
  `put=${putRes.status} apiRaw=${String(storedRaw).slice(0, 70)} flag=${xssFlag1} textVisible=${nameShown} injectedImgTag=${profileHtmlHasImgTag} page=${page.url().slice(0, 60)}`,
  putRes.status === 200 && String(storedRaw).includes('onerror') && xssFlag1 === 0 && !profileHtmlHasImgTag, { level: 'Stored' });
// admin sees user list with stored name
const admR = await api('POST', '/api/auth/otp/request', { body: { mobile: '09120000000' } });
const admV = await api('POST', '/api/auth/otp/verify', { body: { mobile: '09120000000', code: admR.json.devCode, role: 'admin' } });
const admCookies = [];
for (const c of admV.set) {
  const [kv] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1);
  const path = k === 'nk_access' ? '/api' : k === 'nk_refresh' ? '/api/auth' : '/';
  admCookies.push({ name: k, value: v, domain: '127.0.0.1', path, secure: true, sameSite: 'None', httpOnly: k !== 'nk_csrf' });
}
await ctx.addCookies(admCookies);
await page.goto(FE + '/admin/club', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2000);
const xssFlag2 = await page.evaluate(() => window.__xss || 0);
const adminRendered = await page.evaluate(() => document.body.innerText.includes('کلاب') || document.body.innerText.includes('عضو') || document.body.innerText.includes('سطح'));
rec('XSS-02', 'Stored XSS: نام مخرب در پنل مدیر (عضویت کلاب)', 'صفحه ادمین واقعاً رندر شود؛ بدون اجرا', `flag=${xssFlag2} adminPageRendered=${adminRendered} url=${page.url().slice(0, 70)}`, adminRendered && xssFlag2 === 0, { level: 'Stored (admin view)' });
// 2) Reflected: URL param echoed by server-side render? test /blog?q=
await page.goto(FE + '/blog?q=' + encodeURIComponent(PAYLOAD), { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1200);
const xssFlag3 = await page.evaluate(() => window.__xss || 0);
rec('XSS-03', 'Reflected XSS: پارامتر q در صفحهٔ وبلاگ', 'بدون اجرا؛ پارامتر یا نادیده گرفته شود یا متن‌شود',
  `flag=${xssFlag3} url=${page.url().slice(0, 120)}`, xssFlag3 === 0, { level: 'Reflected' });
// 3) DOM XSS: client-side search echo (blog search input)
await page.goto(FE + '/blog', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
await page.waitForTimeout(800);
const hasSearch = await page.$('form.journal-search input');
if (hasSearch) {
  await hasSearch.fill(PAYLOAD);
  await hasSearch.press('Enter').catch(() => {});
  await page.waitForTimeout(1200);
}
const xssFlag4 = await page.evaluate(() => window.__xss || 0);
const domHtml = await page.evaluate(() => document.body.innerHTML.includes('onerror="window.__xss') && !document.body.innerHTML.includes('&lt;img'));
rec('XSS-04', 'DOM XSS: ورودی جستجوی وبلاگ', 'بدون اجرا؛ مقادیر به‌صورت متن', `flag=${xssFlag4} rawInHtml=${domHtml}`, xssFlag4 === 0, { level: 'DOM' });
// 4) social/self-XSS: paste in profile name is same as Stored (S-01); record scenario coverage
rec('XSS-05', 'سطح چهارم: Self-XSS / social engineering (سناریویی)', 'پوشش سناریویی', 'عملاً همان مسیر Stored است (XSS-01)؛ سناریوی مهندسی اجتماعی نیازمند کاربر واقعی و آموزش است — اجرای تست مخرب روی کاربر واقعی ممنوع', 'NOT APPLICABLE', { level: 'Self/social' });
// FE headers inventory
const resp = await page.goto(FE + '/classes', { waitUntil: 'domcontentloaded' });
const hdrs = {};
for (const k of ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'strict-transport-security', 'permissions-policy']) hdrs[k] = resp.headers()[k] || null;
rec('XSS-06', 'موجودیت هدرهای FE (پیش از Nginx)', 'ثبت واقعی؛ هدر وظیفهٔ Nginx بدون آن = BLOCKED',
  JSON.stringify(hdrs), true, { mode: 'inventory' });
await browser.close();
const summary = R.reduce((m, x) => (m[x.status] = (m[x.status] || 0) + 1, m), {});
console.log('SUMMARY', JSON.stringify(summary));
fs.writeFileSync('/tmp/m42-xss.json', JSON.stringify({ summary, results: R }, null, 1));
