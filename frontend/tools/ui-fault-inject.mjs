/* UI fault injection: API errors, delays, aborts, offline submit, double-submit, session loss. */
import { chromium } from 'playwright';

const BASE = process.env.TEST_BASE_URL || 'http://localhost:5173';
const results = [];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 100)));

// 1) API 500 on /classes
await page.route('**/api/classes**', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'خطای داخلی سرور؛ دوباره تلاش کنید.' }) }));
await page.goto(BASE + '/classes', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);
const h1After500 = await page.locator('h1, .t-h2, [class*="title"]').first().textContent().catch(() => null);
const bodyText500 = (await page.evaluate(() => document.body.innerText)).slice(0, 400);
results.push({ id: 'api500-classes', h1: h1After500?.slice(0, 40), stuckSpinner: /در حال بارگذاری|loading/i.test(bodyText500) && bodyText500.length < 60, pageErrors: pageErrors.length, textSample: bodyText500.replace(/\s+/g, ' ').slice(0, 160) });
await page.unroute('**/api/classes**');
pageErrors.length = 0;

// 2) API 429 on /classes
await page.route('**/api/classes**', (r) => r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'تعداد درخواست زیاد است؛ کمی صبر کنید.' }) }));
await page.goto(BASE + '/classes', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2000);
const body429 = await page.evaluate(() => document.body.innerText);
results.push({ id: 'api429-classes', mentionsLimit: /زیاد|صبر|کمی/i.test(body429), pageErrors: pageErrors.length });
await page.unroute('**/api/classes**');
pageErrors.length = 0;

// 3) delayed API + navigate away mid-request
await page.route('**/api/classes**', async (r) => { await new Promise((res) => setTimeout(res, 3000)); try { await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ classes: [], suggested: [], totalTeachers: 0 }) }); } catch {} });
await page.goto(BASE + '/classes', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
await page.waitForTimeout(400);
await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForTimeout(1500);
const homeOk = await page.locator('h1').first().isVisible();
results.push({ id: 'navigate-away-mid-request', homeStillOk: homeOk, pageErrors: pageErrors.length });
await page.unroute('**/api/classes**');
pageErrors.length = 0;

// 4) aborted request (connection drop mid-flight)
await page.route('**/api/blog**', (r) => r.abort('connectionreset'));
await page.goto(BASE + '/blog', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);
const bodyAbort = await page.evaluate(() => document.body.innerText);
results.push({ id: 'aborted-request-blog', notStuck: bodyAbort.length > 30, pageErrors: pageErrors.length, sample: bodyAbort.replace(/\s+/g, ' ').slice(0, 120) });
await page.unroute('**/api/blog**');
pageErrors.length = 0;

// 5) offline mid-form-submit on contact form (form data must survive)
await page.goto(BASE + '/contact', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
const nameInput = page.locator('input[name="name"], input[type="text"]').first();
if (await nameInput.count()) {
  await nameInput.fill('کاربر قطع شبکه');
  const msgBox = page.locator('textarea').first();
  if (await msgBox.count()) await msgBox.fill('پیام آزمون قطع شبکه در حین ارسال.');
  await ctx.setOffline(true);
  await Promise.all([
    page.locator('button[type="submit"], button:has-text("ارسال")').first().click().catch(() => {}),
    page.waitForTimeout(3000),
  ]);
  const retained = await nameInput.inputValue();
  const bodyOffline = await page.evaluate(() => document.body.innerText);
  results.push({ id: 'offline-mid-submit', valueRetained: retained === 'کاربر قطع شبکه', showsError: /خطا|ناموفق|دوباره|قطع|مشکل/i.test(bodyOffline), fakeSuccess: /با موفقیت|ارسال شد/i.test(bodyOffline) });
  await ctx.setOffline(false);
} else {
  results.push({ id: 'offline-mid-submit', note: 'contact form not found at /contact' });
}

// 6) double-click submit — count real POSTs
let contactPosts = 0;
await page.route('**/api/contact', async (r) => {
  if (r.request().method() === 'POST') contactPosts++;
  await new Promise((res) => setTimeout(res, 800));
  r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
});
await page.goto(BASE + '/contact', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
if (await nameInput.count()) {
  await nameInput.fill('کاربر دوبار کلیک');
  const msgBox = page.locator('textarea').first();
  if (await msgBox.count()) await msgBox.fill('پیام آزمون دوبار کلیک سریع روی دکمهٔ ارسال.');
  const btn = page.locator('button[type="submit"], button:has-text("ارسال")').first();
  await btn.click();
  await btn.click({ force: true }).catch(() => {});
  await page.waitForTimeout(2500);
  results.push({ id: 'double-click-submit', posts: contactPosts });
  await page.unroute('**/api/contact**');
} else {
  results.push({ id: 'double-click-submit', note: 'form not found' });
}

// 7) session loss mid-use → clear cookies then open panel
const loginCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const lp = await loginCtx.newPage();
await lp.goto(BASE + '/login', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
const mobileInput = lp.locator('input[inputmode*="numeric"], input[type="tel"], input[name*="mobile"]').first();
if (await mobileInput.count()) {
  await mobileInput.fill('09120000001');
  const sendBtn = lp.locator('button:has-text("ارسال"), button:has-text("تأیید")').first();
  await sendBtn.click().catch(() => {});
  await lp.waitForTimeout(1500);
  const codeInput = lp.locator('input[inputmode*="numeric"]:not([inputmode*="tel"])').nth(1).catch?.(() => null);
  // OTP entry may be segmented; fill via keyboard
  await lp.keyboard.type('12345', { delay: 60 }).catch(() => {});
  await lp.waitForTimeout(1500);
  // (login may not complete with fake OTP — session-loss test proceeds by clearing cookies after whatever state)
}
await loginCtx.clearCookies();
await lp.goto(BASE + '/panel', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
await lp.waitForTimeout(2000);
const panelUrl = lp.url();
const panelText = await lp.evaluate(() => document.body.innerText);
results.push({ id: 'session-loss-panel', redirectedAwayFromPanel: !panelUrl.includes('/panel'), showsAuthRequirement: /ورود|وارد|حساب|شماره/i.test(panelText), crashed: panelText.length < 40 });

await browser.close();
console.log(JSON.stringify({ results, totalPageErrors: pageErrors.length }, null, 1));
