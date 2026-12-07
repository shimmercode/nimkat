/* Slow-network + offline evidence for checklist item 30 (final debug audit). */
import { chromium } from 'playwright';

const BASE = process.env.TEST_BASE_URL || 'http://localhost:5173';
const exe = process.env.CHROMIUM_EXECUTABLE_PATH;
const out = [];
const browser = await chromium.launch({ executablePath: exe });

// --- Slow 3G (CDP): 400kbps down/up, 400ms RTT ---
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 400,
    downloadThroughput: 50 * 1024, // 400kbps
    uploadThroughput: 50 * 1024,
  });
  const t0 = Date.now();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  const domMs = Date.now() - t0;
  const h1 = await page.locator('.hero h1, h1').first().textContent();
  const h1Visible = await page.locator('h1').first().isVisible();
  const searchBtn = await page.locator('.hero-search-btn, button:has-text("جستجو")').first().isVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  // font swap: text must be visible in fallback before fonts finish; then fonts load
  await page.waitForFunction(() => document.fonts.status === 'loaded', { timeout: 60000 }).catch(() => out.push('fonts-not-loaded-under-throttle'));
  const fontsLoaded = await page.evaluate(() => document.fonts.status);
  const heroImg = await page.evaluate(() => { const i = document.querySelector('.hero-photo, .hero img'); return i ? { src: i.currentSrc?.split('/').pop(), complete: i.complete, natural: i.naturalWidth > 0 } : null; });
  out.push({ scenario: 'slow3G-390', domMs, h1: (h1 || '').slice(0, 40), h1Visible, searchBtn, overflow, fontsLoaded, heroImg });
  await ctx.close();
}

// --- Offline after first online visit (service worker / fallback) ---
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1500); // let SW register
  const swState = await page.evaluate(async () => ('serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistration())?.active?.state ?? 'none' : 'unsupported'));
  await ctx.setOffline(true);
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
  const offlineMarker = await page.evaluate(() => ({
    title: document.title.slice(0, 60),
    hasOfflineCopy: /offline|آفلاین/i.test(document.body?.innerText?.slice(0, 4000) || '') || /offline/i.test(document.title),
    bodyLen: (document.body?.innerText || '').length,
  }));
  out.push({ scenario: 'offline-after-visit', swState, ...offlineMarker });
  await ctx.close();
}

await browser.close();
console.log(JSON.stringify(out, null, 2));
