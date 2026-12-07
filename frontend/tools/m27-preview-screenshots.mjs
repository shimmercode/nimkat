/* مأموریت ۲۷ — اسکرین‌شات واقعی از preview در حال اجرا (نقشهٔ ایران، ماسکات شناور، کلاب گیمیفاید) */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'fs';

const BASE = process.env.TEST_BASE_URL || 'http://localhost:5173';
const OUT = new URL('../../preview-shots-m27/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  ['1440', { width: 1440, height: 900 }],
  ['768', { width: 768, height: 1024 }],
  ['390', { width: 390, height: 844 }],
];

const PAGES = [
  { id: '01-home-map-mascot', path: '/', auth: null },
  { id: '02-login', path: '/login', auth: null },
  { id: '03-classes', path: '/classes', auth: null },
  { id: '04-teacher-profile', path: '/teachers/1', auth: null },
  { id: '05-club-public', path: '/club', auth: null },
  { id: '06-panel-student', path: '/panel', auth: 'student' },
  { id: '07-admin-teaching', path: '/admin/teaching', auth: 'admin' },
  { id: '08-editor-builder', path: '/editor', auth: 'admin' },
  { id: '09-blog', path: '/blog', auth: null },
];

const CLUB_TABS = [
  ['club-overview-wheel-missions', 'مسیر رشد'],
  ['club-missions', 'مأموریت‌ها'],
  ['club-rewards-shop', 'جوایز'],
  ['club-medals', 'افتخارات'],
  ['club-coin-history', 'کیف سکه'],
  ['club-league-ranking', 'لیگ نیمکت'],
  ['club-reports-heatmap', 'فعالیت و گزارش'],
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
const contexts = { guest: await browser.newContext(), student: await browser.newContext(), admin: await browser.newContext() };
for (const [key, mobile] of [['student', '09120000001'], ['admin', '09120000000']]) {
  const tmp = await contexts[key].newPage();
  await otpLogin(tmp, mobile);
  await tmp.close();
}

const report = [];
for (const spec of PAGES) {
  for (const [label, vp] of VIEWPORTS) {
    const page = await contexts[spec.auth || 'guest'].newPage();
    await page.setViewportSize(vp);
    try {
      await page.goto(`${BASE}${spec.path}`, { waitUntil: 'load', timeout: 30000 });
      await page.waitForTimeout(800);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 1) report.push(`${spec.id} @${label}: overflow-x=${overflow}px`);
      await page.screenshot({ path: `${OUT}${spec.id}-${label}.png`, fullPage: true });
      console.log(`OK ${spec.id} @${label}`);
    } catch (e) {
      report.push(`${spec.id} @${label}: ERROR ${String(e).slice(0, 100)}`);
      console.log(`FAIL ${spec.id} @${label}`);
    }
    await page.close();
  }
}

// تب‌های کلاب (دانش‌آموز) — شامل گردونه، مأموریت‌ها، مدال‌ها، لیگ، heatmap
for (const [label, vp] of VIEWPORTS) {
  const page = await contexts.student.newPage();
  await page.setViewportSize(vp);
  try {
    await page.goto(`${BASE}/panel/club`, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(800);
    for (const [name, tab] of CLUB_TABS) {
      await page.getByRole('button', { name: tab }).first().click();
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${OUT}10-${name}-${label}.png`, fullPage: true });
      console.log(`OK club/${name} @${label}`);
    }
  } catch (e) {
    report.push(`club @${label}: ERROR ${String(e).slice(0, 100)}`);
  }
  await page.close();
}

console.log('\n=== OVERFLOW / ERROR REPORT ===');
console.log(report.length ? report.join('\n') : 'هیچ overflow و هیچ خطا');
await browser.close();
