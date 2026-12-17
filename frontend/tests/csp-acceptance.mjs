/* M43 (B-41-02) CSP acceptance — run against a PRODUCTION server:
     npm run build && npm start        (frontend, NODE_ENV=production → enforcing CSP)
     npm start --prefix ../backend     (API on :8000, if not already up)
     node tests/csp-acceptance.mjs     (BASE_URL=http://127.0.0.1:5173 by default)
   CSP_EXPECT=report-only  → validates the Report-Only header instead (diagnostic pass).
   The script asserts: the header exists, 'unsafe-eval' is absent in production, and a real
   browser reports ZERO securitypolicyviolation events across home/login/classes/blog/
   payment/panel/admin-users plus a full OTP login flow. Exit code 0 = PASS. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const EXPECT = process.env.CSP_EXPECT || 'enforce'; // 'enforce' | 'report-only'
const EXEC = process.env.CHROMIUM_EXECUTABLE_PATH || '';

const failures = [];
const notes = [];
const check = (ok, label) => { if (ok) notes.push(`PASS ${label}`); else { failures.push(`FAIL ${label}`); console.error(`FAIL ${label}`); } };

function assertHeader(headers, label) {
  const enforcing = headers['content-security-policy'];
  const reportOnly = headers['content-security-policy-report-only'];
  if (EXPECT === 'report-only') {
    check(!!reportOnly, `${label}: Report-Only header present`);
    if (reportOnly) check(!/unsafe-eval/.test(reportOnly) || process.env.NODE_ENV !== 'production', `${label}: report-only content captured`);
  } else {
    check(!!enforcing, `${label}: enforcing Content-Security-Policy present`);
    if (enforcing) {
      check(!/unsafe-eval/.test(enforcing), `${label}: no unsafe-eval in production CSP`);
      check(/default-src 'self'/.test(enforcing), `${label}: default-src 'self'`);
      check(/frame-ancestors 'self'/.test(enforcing), `${label}: frame-ancestors locked to documented embed origins`);
      check(/object-src 'none'/.test(enforcing), `${label}: object-src 'none'`);
    }
  }
}

async function newPage(browser) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__cspViolations.push(`${e.violatedDirective} → ${e.blockedURI} (${e.effectiveDirective})`);
    });
  });
  return { ctx, page };
}

async function visit(browser, path, label) {
  const { ctx, page } = await newPage(browser);
  // 'load' (not networkidle): the payment result page keeps polling and never goes idle.
  const resp = await page.goto(path, { waitUntil: 'load', timeout: 45000 }).catch((e) => ({ err: e }));
  if (resp && resp.err) { failures.push(`FAIL ${label}: navigation ${resp.err.message}`); await ctx.close(); return null; }
  assertHeader(resp.headers(), label);
  await page.waitForTimeout(800);
  const violations = await page.evaluate(() => window.__cspViolations || []);
  check(violations.length === 0, `${label}: zero CSP violations${violations.length ? ` — ${violations.join(' | ')}` : ''}`);
  return { ctx, page };
}

async function login(page, mobile) {
  await page.goto(`${BASE}/login`, { waitUntil: 'load' });
  // On dev, hydration can reset a pre-hydration fill; refill until the button enables.
  const mobileField = page.getByLabel('شماره موبایل', { exact: true });
  const sendBtn = page.getByRole('button', { name: 'ارسال کد تأیید' });
  for (let i = 0; i < 20 && !(await sendBtn.isEnabled().catch(() => false)); i++) {
    await mobileField.fill(mobile).catch(() => {});
    await page.waitForTimeout(500);
  }
  if (!(await sendBtn.isEnabled().catch(() => false))) throw new Error('send-code button never enabled');
  // Click may still land before hydration wires the handler; retry until the request fires.
  let otp = null;
  for (let attempt = 0; attempt < 6 && !otp; attempt++) {
    const response = page.waitForResponse((r) => r.url().includes('/auth/otp/request'), { timeout: 5000 }).catch(() => null);
    await page.getByRole('button', { name: 'ارسال کد تأیید' }).click();
    const resp = await response;
    if (resp) otp = await resp.json();
    else await page.waitForTimeout(800);
  }
  if (!otp) throw new Error('otp request never fired');
  if (!otp.devCode) throw new Error(`no devCode for ${mobile}: ${JSON.stringify(otp)}`);
  const boxes = page.locator('.otp-boxes input');
  for (let i = 0; i < 5; i++) await boxes.nth(i).fill(otp.devCode[i]);
  const verifyResp = page.waitForResponse((r) => r.url().includes('/auth/otp/verify'));
  await page.getByRole('button', { name: 'تأیید و ورود' }).click();
  await verifyResp;
  await page.waitForURL(/\/(panel|admin)/, { timeout: 20000 });
}

const browser = await chromium.launch({
  executablePath: EXEC || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
try {
  // Static/public pages.
  for (const [path, label] of [
    ['/', 'home'], ['/login', 'login'], ['/classes', 'classes'], ['/blog', 'blog'],
    ['/payment/result?id=m43-csp-probe', 'payment-result'],
  ]) {
    const r = await visit(browser, `${BASE}${path}`, label);
    if (r) await r.ctx.close();
  }

  // Authenticated panel flow (OTP login under CSP).
  const panel = await newPage(browser);
  const pResp = await panel.page.goto(`${BASE}/`, { waitUntil: 'load' });
  assertHeader(pResp.headers(), 'pre-login home');
  await login(panel.page, `0936${Date.now().toString().slice(-7)}`);
  const panelResp = await panel.page.waitForResponse((r) => r.url().includes('/api/auth/me') && r.ok()).catch(() => null);
  if (panelResp) assertHeader(panelResp.headers(), 'auth/me API response');
  await panel.page.waitForTimeout(600);
  const panelViolations = await panel.page.evaluate(() => window.__cspViolations || []);
  check(panelViolations.length === 0, `panel after OTP login: zero CSP violations${panelViolations.length ? ` — ${panelViolations.join(' | ')}` : ''}`);
  await panel.ctx.close();

  // Admin users page (M43 panel) under CSP.
  const adm = await newPage(browser);
  await login(adm.page, '09120000000');
  await adm.page.goto(`${BASE}/admin/users`, { waitUntil: 'load' });
  const heading = await adm.page.getByRole('heading', { name: 'کاربران و دسترسی' })
    .waitFor({ state: 'visible', timeout: 20000 }).then(() => true).catch(() => false);
  check(heading, 'admin/users renders under CSP');
  await adm.page.waitForTimeout(600);
  const admViolations = await adm.page.evaluate(() => window.__cspViolations || []);
  check(admViolations.length === 0, `admin/users: zero CSP violations${admViolations.length ? ` — ${admViolations.join(' | ')}` : ''}`);
  await adm.ctx.close();
} finally {
  await browser.close();
}

console.log(`\nCSP acceptance (${EXPECT}) against ${BASE}: ${notes.length} passed, ${failures.length} failed.`);
for (const n of failures) console.error(n);
process.exit(failures.length ? 1 : 0);
