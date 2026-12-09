import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const client = await page.context().newCDPSession(page);
const styleSheetTexts = new Map();
client.on('CSS.styleSheetAdded', async (h) => {
  try { const { text } = await client.send('CSS.getStyleSheetText', { styleSheetId: h.header.styleSheetId }); styleSheetTexts.set(h.header.styleSheetId, { text, href: h.header.sourceURL }); } catch {}
});
await client.send('DOM.enable');
await client.send('CSS.enable');
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
// Force style resolution + trigger matching by scrolling
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await page.waitForTimeout(800);
const { ruleUsage } = await client.send('CSS.startRuleUsageTracking');
// re-fetch after tracking window: usage collected on next stop
const res = await client.send('CSS.stopRuleUsageTracking');
let totalRules = 0, usedRules = 0, totalBytes = 0, usedBytes = 0;
for (const u of res.ruleUsage) {
  const st = styleSheetTexts.get(u.styleSheetId);
  if (!st || !st.href || !st.href.includes('_next')) continue; // only app CSS bundles
  const len = Math.max(0, u.end - u.start);
  totalRules++; totalBytes += len;
  if (u.used) { usedRules++; usedBytes += len; }
}
console.log(`app CSS rules: ${totalRules}, used: ${usedRules} (${(usedRules/Math.max(1,totalRules)*100).toFixed(1)}%), bytes tracked: ${totalBytes}, used bytes: ${usedBytes} (${(usedBytes/Math.max(1,totalBytes)*100).toFixed(1)}%)`);
const bySheet = {};
for (const u of res.ruleUsage) {
  const st = styleSheetTexts.get(u.styleSheetId); if (!st?.href?.includes('_next')) continue;
  bySheet[st.href.split('/').pop()] ??= { total: 0, used: 0 };
  bySheet[st.href.split('/').pop()].total++; if (u.used) bySheet[st.href.split('/').pop()].used++;
}
console.log(JSON.stringify(bySheet, null, 1));
await browser.close();
