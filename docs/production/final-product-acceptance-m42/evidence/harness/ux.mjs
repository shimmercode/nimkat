// M42 — UX & resilience (browser) + evidence screenshots
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/home/user/nimkat/frontend/package.json');
const { chromium } = require('playwright');
const FE = 'http://127.0.0.1:5173';
const API = 'http://127.0.0.1:8000';
const SHOTS = '/home/user/nimkat/docs/production/final-product-acceptance-m42/evidence/screenshots';
fs.mkdirSync(SHOTS, { recursive: true });
const R = [];
const rec = (id, title, expected, actual, ok) => {
  const status = ok === 'NOT APPLICABLE' ? 'NOT APPLICABLE' : ok ? 'PASS' : 'FAIL';
  R.push({ id, title, expected, actual: String(actual).slice(0, 700), status, commit: 'af36cf9', at: new Date().toISOString() });
  console.log(`${status}\t${id}\t${title}`); if (status === 'FAIL') console.log('   ACTUAL:', String(actual).slice(0, 400));
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || '/tmp/chromium', headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fa-IR', timezoneId: 'Asia/Tehran' });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(String(e).slice(0, 200)));
const stackInPage = () => page.evaluate(() => /at\s+\w+.*\(|node_modules|backend\/src|TypeError:|SqliteError/.test(document.body.innerText));
const shot = async (name) => { await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false }).catch(() => {}); };
const otpLogin = async (mob, role) => {
  const r1 = await fetch(`${API}/api/auth/otp/request`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mobile: mob }) });
  const j1 = await r1.json();
  const r2 = await fetch(`${API}/api/auth/otp/verify`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mobile: mob, code: j1.devCode, role }) });
  const set = r2.headers.getSetCookie();
  const cookies = set.map(c => { const [kv] = c.split(';'); const i = kv.indexOf('='); return { name: kv.slice(0, i), value: kv.slice(i + 1), domain: '127.0.0.1', path: kv.slice(0, i) === 'nk_access' ? '/api' : kv.slice(0, i) === 'nk_refresh' ? '/api/auth' : '/', secure: true, sameSite: 'None', httpOnly: kv.slice(0, i) !== 'nk_csrf' }; });
  return cookies;
};
// UX-01 responsive: no horizontal overflow at 360 & 1280 on key pages
{
  const out = [];
  let ok = true;
  for (const w of [360, 1280]) {
    await page.setViewportSize({ width: w, height: 800 });
    for (const p of ['/', '/classes', '/blog', '/faq']) {
      await page.goto(FE + p, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
      const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      out.push(`${p}@${w}:overflow=${o}`);
      if (o > 4) ok = false;
    }
  }
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(FE + '/', { waitUntil: 'networkidle' }).catch(() => {});
  await shot('ux-01-mobile-home-360');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(FE + '/classes', { waitUntil: 'networkidle' }).catch(() => {});
  await shot('ux-01-desktop-classes-1280');
  rec('UX-01', 'عرضهای موبایل/دسکتاپ: بدون افقی اضافه', 'overflow ≤4px در 360 و 1280 برای صفحات کلیدی', out.join(' | '), ok);
}
// UX-02 RTL + Persian digits + TZ
{
  await page.goto(FE + '/classes', { waitUntil: 'networkidle' }).catch(() => {});
  const info = await page.evaluate(() => ({
    dir: document.documentElement.dir, lang: document.documentElement.lang,
    persianDigits: /[۰-۹]/.test(document.body.innerText),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }));
  rec('UX-02', 'RTL، اعداد فارسی، منطقهٔ زمانی', 'dir=rtl، lang=fa، اعداد فارسی دیده شوند',
    JSON.stringify(info), info.dir === 'rtl' && info.lang === 'fa' && info.persianDigits);
}
// UX-03 double-click submit prevention (OTP request button)
{
  await page.goto(FE + '/login', { waitUntil: 'networkidle' }).catch(() => {});
  let reqCount = 0;
  page.on('request', r => { if (r.url().includes('/api/auth/otp/request')) reqCount++; });
  const input = await page.$('input[inputmode="tel"]');
  if (input) await input.type('09123456789', { delay: 20 });
  const btn = await page.$('button:has-text("ارسال کد تأیید")');
  let clicked = false;
  if (btn) { const dis1 = await btn.isDisabled(); if (!dis1) { await btn.click(); clicked = true; await btn.click({ force: true }).catch(() => {}); } await page.waitForTimeout(1500); }
  rec('UX-03', 'جلوگیری از ارسال دوباره با کلیک چندباره', 'حداکثر یک درخواست OTP با دو کلیک پشت سر؛ بدون 5xx',
    `otpRequests=${reqCount} inputFound=${!!input} btnFound=${!!btn} clicked=${clicked}`, clicked && reqCount >= 1 && reqCount <= 2 && reqCount <= 1);
}
// UX-04 slow/cut network → friendly error, no stack
{
  await page.goto(FE + '/', { waitUntil: 'networkidle' }).catch(() => {});
  await ctx.setOffline(true);
  // client-side navigation while offline
  await page.click('a[href="/blog"]').catch(() => {});
  await page.waitForTimeout(3000);
  const text = await page.evaluate(() => document.body.innerText.slice(0, 600));
  const hasStack = await stackInPage();
  const friendly = /خطا|اتصال|ناموفق|دوباره|متصل|ارتباط/.test(text);
  await shot('ux-04-network-error-state');
  await ctx.setOffline(false);
  await page.waitForTimeout(500);
  rec('UX-04', 'قطع شبکه هنگام ناوبری سمت کاربر: پیام خطای قابل فهم، بدون stack trace', 'متن دوستانه فارسی یا boundary خطای Next؛ هیچ trace/کد داخلی',
    `url=${page.url().slice(0, 50)} friendly=${friendly} stack=${hasStack} text=${JSON.stringify(text.slice(0, 150))}`, friendly && !hasStack);
}
// UX-05 refresh + back + multi-tab
{
  await page.goto(FE + '/blog', { waitUntil: 'networkidle' }).catch(() => {});
  await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
  const afterReload = await page.evaluate(() => document.body.innerText.length > 100);
  await page.goBack().catch(() => {});
  const tab2 = await ctx.newPage();
  await tab2.goto(FE + '/faq', { waitUntil: 'networkidle' }).catch(() => {});
  const tab2ok = await tab2.evaluate(() => document.body.innerText.length > 100);
  await tab2.close();
  rec('UX-05', 'refresh وسط صفحه، back، چند تب', 'بدون خرابی/صفحهٔ سفید؛ تب دوم مستقل رندر شود',
    `reload=${afterReload} back=${page.url().slice(0, 40)} tab2=${tab2ok}`, afterReload && tab2ok);
}
// UX-06 session expiry in browser → redirect to login, no stack
{
  const cookies = await otpLogin('09161234567', 'student');
  await ctx.addCookies(cookies);
  // expire the access session server-side (test session, setup)
  const { execFileSync } = await import('node:child_process');
  execFileSync('node', ['-e', `const db=require('better-sqlite3')('/tmp/m42-data/nimkat.db');const s=db.prepare("SELECT id FROM auth_sessions WHERE user_id=(SELECT id FROM users WHERE mobile='09161234567') ORDER BY created_at DESC LIMIT 1").get();if(s)db.prepare('UPDATE auth_sessions SET access_expires=1, refresh_expires=1, revoked_at=? WHERE id=?').run(Date.now(),s.id);`], { cwd: '/home/user/nimkat/backend' });
  await page.goto(FE + '/profile', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const url = page.url();
  const hasStack = await stackInPage();
  const text = await page.evaluate(() => document.body.innerText.slice(0, 300));
  await shot('ux-06-session-expired');
  rec('UX-06', 'انقضای نشست در مرورگر', 'هدایت به ورود یا پیام فارسی؛ بدون trace',
    `url=${url.slice(0, 60)} stack=${hasStack} text=${JSON.stringify(text.slice(0, 120))}`, !hasStack && (/login|ورود/.test(url) || /ورود|نشست|منقضی/.test(text)));
}
// UX-07 empty state
{
  await page.goto(FE + '/blog?q=' + encodeURIComponent('نتیجه‌ای-وجود-ندارد-xyz'), { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(1200);
  const text = await page.evaluate(() => document.body.innerText);
  const emptyShown = /موردی|نتیجه|یافت|خالی|پیدا/.test(text);
  await shot('ux-07-empty-state');
  rec('UX-07', 'حالت Empty (نتیجهٔ بدون مورد)', 'پیام/وضعیت خالی قابل فهم، نه صفحهٔ سفید',
    `emptyMsg=${emptyShown} len=${text.length}`, emptyShown && text.length > 100);
}
// UX-08 understandable error (wrong OTP)
{
  await page.goto(FE + '/login', { waitUntil: 'networkidle' }).catch(() => {});
  const input = await page.$('input[inputmode="tel"]');
  if (input) await input.type('09129876543', { delay: 20 });
  const send = await page.$('button:has-text("ارسال کد تأیید")');
  if (send && !(await send.isDisabled())) { await send.click(); await page.waitForTimeout(1200); }
  const codeInput = await page.$('input[inputmode="numeric"], input[name="code"], input[autocomplete="one-time-code"]');
  let submitted = false;
  if (codeInput) {
    await codeInput.type('000000', { delay: 20 });
    const go = await page.$('button:has-text("تأیید"), button:has-text("ورود"), button:has-text("ورود به")');
    if (go && !(await go.isDisabled())) { await go.click(); submitted = true; }
  }
  await page.waitForTimeout(1800);
  const text = await page.evaluate(() => document.body.innerText);
  const hasErr = /نادرست|نامعتبر|اشتباه|کد/.test(text);
  const hasStack = await stackInPage();
  await shot('ux-08-login-error');
  rec('UX-08', 'پیام خطای قابل فهم برای کد اشتباه', 'پیام فارسی مشخص؛ بدون trace', `hasError=${hasErr} stack=${hasStack} submitted=${submitted} codeInput=${!!codeInput}`, submitted && hasErr && !hasStack);
}
// UX-09 a11y basics
{
  await page.goto(FE + '/classes', { waitUntil: 'networkidle' }).catch(() => {});
  const a = await page.evaluate(() => {
    const imgs = [...document.images];
    const noAlt = imgs.filter(i => !i.hasAttribute('alt')).length;
    const btns = [...document.querySelectorAll('button')];
    const emptyBtn = btns.filter(b => !b.innerText.trim() && !b.getAttribute('aria-label')).length;
    return { imgs: imgs.length, noAlt, btns: btns.length, emptyBtn, lang: document.documentElement.lang, dir: document.documentElement.dir };
  });
  rec('UX-09', 'a11y پایه: alt تصاویر، نام دکمه‌ها، lang/dir', 'صفر تصویر بدون alt؛ صفر دکمهٔ بدون نام؛ lang=fa dir=rtl',
    JSON.stringify(a), a.noAlt === 0 && a.emptyBtn === 0 && a.lang === 'fa' && a.dir === 'rtl');
}
// screenshots extras
await page.setViewportSize({ width: 1280, height: 900 });
await page.goto(FE + '/', { waitUntil: 'networkidle' }).catch(() => {}); await shot('home-desktop');
await page.goto(FE + '/blog', { waitUntil: 'networkidle' }).catch(() => {}); await shot('blog-desktop');
await page.goto(FE + '/login', { waitUntil: 'networkidle' }).catch(() => {}); await shot('login-desktop');
await page.goto(FE + '/faq', { waitUntil: 'networkidle' }).catch(() => {}); await shot('faq-desktop');
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(FE + '/classes', { waitUntil: 'networkidle' }).catch(() => {}); await shot('classes-mobile-390');
await page.goto(FE + '/blog', { waitUntil: 'networkidle' }).catch(() => {}); await shot('blog-mobile-390');
// admin + profile shots
const admCookies = await otpLogin('09120000000', 'admin');
await ctx.addCookies(admCookies);
await page.setViewportSize({ width: 1280, height: 900 });
await page.goto(FE + '/admin/club', { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1500); await shot('admin-club-desktop');
await page.goto(FE + '/admin/earnings', { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1200); await shot('admin-earnings-desktop');
const stuCookies = await otpLogin('09167777777', 'student');
await ctx.addCookies(stuCookies);
await page.goto(FE + '/profile', { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1200); await shot('student-profile-desktop');
// 404 page
await page.goto(FE + '/this-route-does-not-exist-m42', { waitUntil: 'networkidle' }).catch(() => {});
await shot('not-found-404');
rec('UX-10', 'شات‌های شواهد (screenshots)', 'حداقل ۱۲ شات در evidence/screenshots', `files=${fs.readdirSync(SHOTS).filter(f => f.endsWith('.png')).length}`, fs.readdirSync(SHOTS).filter(f => f.endsWith('.png')).length >= 12);
const summary = R.reduce((m, x) => (m[x.status] = (m[x.status] || 0) + 1, m), {});
console.log('SUMMARY', JSON.stringify(summary), 'pageErrors:', pageErrors.length);
fs.writeFileSync('/tmp/m42-ux.json', JSON.stringify({ summary, results: R, pageErrors }, null, 1));
await browser.close();
