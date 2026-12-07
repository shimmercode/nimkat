/* مأموریت ۲۶ — اسکرین‌شات واقعی از preview در حال اجرا + چک overflow در سه عرض */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'fs';

const BASE = process.env.TEST_BASE_URL || 'http://localhost:5173';
const OUT = new URL('../../preview-shots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  ['1440', { width: 1440, height: 900 }],
  ['768', { width: 768, height: 1024 }],
  ['390', { width: 390, height: 844 }],
];

const PAGES = [
  { id: '01-home', path: '/', auth: null },
  { id: '02-login', path: '/login', auth: null },
  { id: '03-panel-student', path: '/panel', auth: 'student' },
  { id: '04-admin-teaching', path: '/admin/teaching', auth: 'admin' },
  { id: '05-classes', path: '/classes', auth: null },
  { id: '06-class-detail', path: '/classes/1', auth: null },
  { id: '07-blog', path: '/blog', auth: null },
  { id: '08-admin-blog-cms', path: '/admin/blog', auth: 'admin' },
  { id: '09-editor-builder', path: '/editor', auth: 'admin' },
  { id: '10-league-panel-club', path: '/panel/club', auth: 'student' },
  { id: '11-club-public', path: '/club', auth: null },
  { id: '12-panel-profile-settings', path: '/panel/profile', auth: 'student' },
  { id: '13-teacher-public', path: '/teachers/2', auth: null },
  { id: '14-panel-calendar', path: '/panel/calendar', auth: 'student' },
];

async function otpLogin(page, mobile) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel('شماره موبایل', { exact: true }).fill(mobile);
  const response = page.waitForResponse((r) => r.url().includes('/auth/otp/request'));
  await page.getByRole('button', { name: 'ارسال کد تأیید' }).click();
  const otp = await (await response).json();
  const boxes = page.locator('.otp-boxes input');
  for (let i = 0; i < 5; i++) await boxes.nth(i).fill(otp.devCode[i]);
  await page.getByRole('button', { name: 'تأیید و ورود' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });

// سه کانتکست مجزا: مهمان، دانش‌آموز، مدیر (کوکی‌ها بین نقاط اشتراک نباشد)
const contexts = {
  guest: await browser.newContext(),
  student: await browser.newContext(),
  admin: await browser.newContext(),
};
for (const key of ['student', 'admin']) {
  const tmp = await contexts[key].newPage();
  await otpLogin(tmp, key === 'student' ? '09120000001' : '09120000000');
  await tmp.close();
}

const overflowReport = [];
for (const spec of PAGES) {
  for (const [label, vp] of VIEWPORTS) {
    const page = await contexts[spec.auth || 'guest'].newPage();
    await page.setViewportSize(vp);
    try {
      await page.goto(`${BASE}${spec.path}`, { waitUntil: 'load', timeout: 30000 });
      await page.waitForTimeout(700);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 1) overflowReport.push(`${spec.id} @${label}: overflow-x=${overflow}px`);
      await page.screenshot({ path: `${OUT}${spec.id}-${label}.png`, fullPage: true });
      console.log(`OK ${spec.id} @${label}`);
    } catch (e) {
      overflowReport.push(`${spec.id} @${label}: ERROR ${String(e).slice(0, 120)}`);
      console.log(`FAIL ${spec.id} @${label}`);
    }
    await page.close();
  }
}

console.log('\n=== OVERFLOW / ERROR REPORT ===');
console.log(overflowReport.length ? overflowReport.join('\n') : 'هیچ overflow و هیچ خطا — همهٔ ۴۲ نما تمیز');
await browser.close();
