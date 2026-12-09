/**
 * Nimkat performance measurement harness (lab).
 * Real Chromium (Playwright) — Web Vitals via PerformanceObserver, resource
 * bytes via Resource Timing, CPU/heap via CDP Performance domain.
 *
 * Usage:  node perf/measure.mjs <label>        → perf/<label>.json
 * e.g.:   node perf/measure.mjs baseline
 *         node perf/measure.mjs after
 *
 * Conditions (identical across labels — keep them stable):
 *  - same server (next start production build) + same seeded DB
 *  - fresh browser context per COLD run, cache disabled
 *  - WARM run = second navigation in the same context, cache enabled
 *  - MEHR05 promo modal pre-dismissed (deterministic; overlay does not shift layout)
 *  - desktop UA at 1440×900, same UA at 390×844 (width-based responsive CSS)
 *  - INP is a lab proxy: keystroke into the first visible input (Event Timing API)
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const BASE = process.env.PERF_BASE_URL || 'http://localhost:5173';
const LABEL = process.argv[2] || 'baseline';
const OUT = path.resolve('perf', `${LABEL}.json`);
const PROMO_KEY = 'nk_first_reg_promo_dismissed_v1';

const VIEWPORTS = [
  { id: 'desktop', width: 1440, height: 900 },
  { id: 'mobile', width: 390, height: 844 },
  // M33 phase-1 requirement: also cover the 768 / 1024 widths
  { id: 'tablet-768', width: 768, height: 1024 },
  { id: 'tablet-1024', width: 1024, height: 768 },
];

const ROUTES = [
  { id: 'home', path: '/' },                    // map section + video thumbnail
  { id: 'login', path: '/login' },
  { id: 'search', path: '/classes' },           // teacher search/list
  { id: 'teacher', path: '/teachers/1' },
  { id: 'class', path: '/classes/5' },          // class detail + booking calendar
  { id: 'student-panel', path: '/panel', auth: 'student' },
  { id: 'booking-calendar', path: '/panel/calendar', auth: 'student' },
  { id: 'teacher-panel', path: '/teacher', auth: 'teacher' },
  { id: 'club', path: '/club' },
  { id: 'league', path: '/panel/club', auth: 'student' }, // league section lives in panel club
  { id: 'blog', path: '/blog' },                // image/content heavy
  // m35: pages required by the performance mission that were not covered yet
  { id: 'student-profile', path: '/panel/profile', auth: 'student' },
  { id: 'student-chat', path: '/panel/chat', auth: 'student' },   // گپ
  { id: 'admin-analytics', path: '/admin/analytics', auth: 'admin' }, // پنل مدیریت (root /admin has no page → 404)
];

// Optional filters for focused re-measurements (kept additive so the full
// default run stays byte-for-byte comparable with earlier labels):
//   PERF_ROUTES=league,home   PERF_VPS=tablet-768   PERF_CACHE=cold
const routeFilter = (process.env.PERF_ROUTES || '').split(',').filter(Boolean);
const vpFilter = (process.env.PERF_VPS || '').split(',').filter(Boolean);
const cacheFilter = process.env.PERF_CACHE || '';
const activeRoutes = routeFilter.length ? ROUTES.filter((r) => routeFilter.includes(r.id)) : ROUTES;
const activeVps = vpFilter.length ? VIEWPORTS.filter((v) => vpFilter.includes(v.id)) : VIEWPORTS;

const SLOW3G = { latency: 400, download: 50_000, upload: 50_000 }; // 400kbps / 400ms RTT profile

const INIT_SCRIPT = `(() => {
  window.__perf = { lcp: null, cls: 0, longtasks: [], events: [] };
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.lcp = { startTime: e.startTime, size: e.size, element: e.element ? (e.element.tagName + '.' + String(e.element.className || '').slice(0, 60)) : null }; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.longtasks.push({ t: e.startTime, d: e.duration }); }).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration >= 16) window.__perf.events.push({ t: e.startTime, d: e.duration, name: e.name, interaction: e.interactionId || null }); }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  } catch (_) {}
  try { localStorage.setItem('${PROMO_KEY}', '1'); } catch (_) {}
})();`;

async function loginCookies(mobile) {
  const r1 = await fetch(`${BASE}/api/auth/otp/request`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mobile }),
  });
  const { devCode } = await r1.json();
  if (!devCode) throw new Error(`no devCode for ${mobile}`);
  const r2 = await fetch(`${BASE}/api/auth/otp/verify`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mobile, code: devCode }),
  });
  if (!r2.ok) throw new Error(`verify failed ${r2.status}`);
  const jar = {};
  for (const [k, v] of r2.headers) {
    if (k === 'set-cookie') { const m = v.match(/^([^=]+)=([^;]*)/); if (m) jar[m[1]] = m[2]; }
  }
  return Object.entries(jar).map(([name, value]) => ({ name, value, domain: 'localhost', path: '/' }));
}

const READ_METRICS = `(async () => {
  const nav = performance.getEntriesByType('navigation')[0] || {};
  const paints = Object.fromEntries(performance.getEntriesByType('paint').map((p) => [p.name, p.startTime]));
  const P = window.__perf || { lcp: null, cls: 0, longtasks: [], events: [] };
  // LCP fallback: some pages never delivered to the init observer — re-read from a fresh buffered observer.
  let lcp = P.lcp;
  if (!lcp) {
    lcp = await new Promise((resolve) => {
      let done = false;
      try {
        const o = new PerformanceObserver((l) => { const es = l.getEntries(); if (es.length && !done) { done = true; const e = es[es.length - 1]; o.disconnect(); resolve({ startTime: e.startTime, element: e.element ? (e.element.tagName + '.' + String(e.element.className || '').slice(0, 60)) : null }); } });
        o.observe({ type: 'largest-contentful-paint', buffered: true });
      } catch (_) {}
      setTimeout(() => { if (!done) { done = true; resolve(null); } }, 400);
    });
  }
  const res = performance.getEntriesByType('resource');
  const bucket = (r) => {
    const n = r.name; const t = r.initiatorType;
    if (n.includes('/api/')) return 'api';
    if (n.includes('/fonts/') || n.endsWith('.woff2')) return 'font';
    if (t === 'script' || n.endsWith('.js')) return 'js';
    if (t === 'css' && !n.endsWith('.woff2') && !n.endsWith('.woff')) return 'css';
    if (t === 'img' || n.match(/\.(png|jpe?g|webp|avif|gif|svg)/)) return 'img';
    if (t === 'link' && !n.endsWith('.woff2')) return 'preload';
    if (t === 'navigation') return 'html';
    return 'other';
  };
  const byType = {};
  let total = 0;
  for (const r of res) {
    const t = bucket(r);
    if (!byType[t]) byType[t] = { count: 0, bytes: 0 };
    byType[t].count += 1;
    byType[t].bytes += r.transferSize || 0;
    total += r.transferSize || 0;
  }
  const api = res.filter((r) => r.name.includes('/api/')).map((r) => ({
    url: r.name.replace(/^.*\\/api\\//, '').slice(0, 70),
    ms: Math.round(r.responseEnd - r.requestStart),
    bytes: r.transferSize || 0,
  }));
  const fcp = paints['first-contentful-paint'] || 0;
  const end = (nav.loadEventEnd || performance.now()) + 500;
  let tbt = 0;
  for (const t of P.longtasks) if (t.t >= fcp && t.t <= end && t.d > 50) tbt += t.d - 50;
  // worst interaction latency (Event Timing, grouped by interactionId; fallback: representative events)
  const byInteraction = {};
  for (const e of P.events) {
    const k = e.interaction || e.name;
    byInteraction[k] = Math.max(byInteraction[k] || 0, e.d);
  }
  const worst = Object.values(byInteraction).reduce((m, d) => Math.max(m, d), 0) || null;
  return {
    ttfb: Math.round(nav.responseStart || 0),
    fcp: Math.round(paints['first-contentful-paint'] || 0),
    dcl: Math.round(nav.domContentLoadedEventEnd || 0),
    load: Math.round(nav.loadEventEnd || 0),
    lcp: lcp ? Math.round(lcp.startTime) : null,
    lcpElement: lcp ? lcp.element : null,
    cls: Number((P.cls || 0).toFixed(4)),
    tbt: Math.round(tbt),
    longTasks: P.longtasks.length,
    maxEventMs: worst,
    reqCount: res.length,
    htmlBytes: nav.transferSize || 0,
    byType,
    totalBytes: total,
    api,
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
  };
})()`;

async function readCdpMetrics(cdp) {
  try {
    const { metrics } = await cdp.send('Performance.getMetrics');
    const get = (n) => metrics.find((m) => m.name === n)?.value;
    return { taskSec: get('TaskDuration') ?? null, heapMB: get('JSHeapUsedSize') ? Math.round(get('JSHeapUsedSize') / 1048576) : null };
  } catch { return { taskSec: null, heapMB: null }; }
}

async function settle(page) {
  await page.waitForLoadState('load').catch(() => {});
  await page.waitForTimeout(1200); // LCP final window + async data
}

async function interact(page) {
  // INP lab proxy: real keystrokes into the first visible input (Event Timing API records them)
  try {
    const input = page.locator('input:visible:not([type="hidden"])').first();
    await input.focus({ timeout: 1500 });
    await input.type('0912', { delay: 50, timeout: 3000 });
    await page.waitForTimeout(400);
  } catch {
    await page.keyboard.press('Shift').catch(() => {});
    await page.waitForTimeout(400);
  }
}

async function runPair(browser, route, vp, { slow3G, cookies }) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  await ctx.addInitScript(INIT_SCRIPT);
  if (cookies?.length) await ctx.addCookies(cookies);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable').catch(() => {});
  await cdp.send('Network.enable').catch(() => {});
  if (slow3G) {
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: SLOW3G.latency, downloadThroughput: SLOW3G.download, uploadThroughput: SLOW3G.upload,
    }).catch(() => {});
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 120)));

  const oneNav = async (cache) => {
    if (cache === 'cold') await cdp.send('Network.setCacheDisabled', { cacheDisabled: true }).catch(() => {});
    else await cdp.send('Network.setCacheDisabled', { cacheDisabled: false }).catch(() => {});
    const before = await readCdpMetrics(cdp);
    const t0 = Date.now();
    await page.goto(BASE + route.path, { waitUntil: 'load', timeout: slow3G ? 90_000 : 30_000 });
    await settle(page);
    await interact(page);
    const m = await page.evaluate(READ_METRICS);
    const after = await readCdpMetrics(cdp);
    m.wallMs = Date.now() - t0;
    m.cpuSec = before.taskSec != null && after.taskSec != null ? Number((after.taskSec - before.taskSec).toFixed(2)) : null;
    if (after.heapMB != null) m.heapMB = after.heapMB;
    m.pageErrors = [...errors];
    errors.length = 0;
    return m;
  };

  // LCP occasionally never emits in this headless environment (no entry in the
  // observer nor the buffered re-read) — retry the navigation a couple of times
  // and keep the best observed value; other metrics stay from the first run.
  const navWithLcpRetry = async (cache) => {
    const m = await oneNav(cache);
    let attempts = 1;
    const maxRetries = slow3G ? 1 : 4;
    while (m.lcp == null && attempts <= maxRetries) {
      attempts++;
      try {
        const again = await oneNav(cache);
        if (again.lcp != null) { m.lcp = again.lcp; m.lcpElement = again.lcpElement; }
      } catch { break; }
    }
    m.lcpAttempts = attempts;
    return m;
  };

  const out = [];
  out.push({ cache: 'cold', metrics: await navWithLcpRetry('cold') });
  if (!slow3G && cacheFilter !== 'cold') out.push({ cache: 'warm', metrics: await navWithLcpRetry('warm') });
  await ctx.close();
  return out;
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-precise-memory-info'],
  });
  const student = await loginCookies('09120000001');
  const teacher = await loginCookies('09120000002');
  const admin = await loginCookies('09120000000');
  const results = [];
  let done = 0;
  const total = ROUTES.length * VIEWPORTS.length * 2 + 4; // cold+warm + slow3g(2 routes × 2 vps)

  for (const vp of activeVps) {
    for (const route of activeRoutes) {
      const cookies = route.auth === 'student' ? student : route.auth === 'teacher' ? teacher : route.auth === 'admin' ? admin : undefined;
      try {
        const runs = await runPair(browser, route, vp, { slow3G: false, cookies });
        for (const r of runs) {
          const m = r.metrics;
          results.push({ route: route.id, path: route.path, viewport: vp.id, cache: r.cache, slow3G: false, auth: route.auth || 'guest', metrics: m });
          console.log(`[${++done}/${total}] ${route.id} ${vp.id} ${r.cache} LCP=${m.lcp} CLS=${m.cls} FCP=${m.fcp} bytes=${m.totalBytes} api=${m.api.length}`);
        }
      } catch (e) {
        results.push({ route: route.id, path: route.path, viewport: vp.id, cache: 'cold', slow3G: false, error: String(e).slice(0, 200) });
        console.log(`[${++done}/${total}] ${route.id} ${vp.id} ERROR ${e}`);
      }
      done++; // counts warm too (approximate progress)
    }
    // Slow 3G: home + search, cold, each viewport (skipped in focused filter runs)
    for (const id of routeFilter.length ? [] : ['home', 'search']) {
      const route = ROUTES.find((r) => r.id === id);
      try {
        const runs = await runPair(browser, route, vp, { slow3G: true, cookies: undefined });
        for (const r of runs) {
          results.push({ route: route.id, path: route.path, viewport: vp.id, cache: r.cache, slow3G: true, auth: 'guest', metrics: r.metrics });
          console.log(`[${++done}/${total}] ${route.id} ${vp.id} slow3G LCP=${r.metrics.lcp} load=${r.metrics.load}`);
        }
      } catch (e) {
        results.push({ route: route.id, path: route.path, viewport: vp.id, cache: 'cold', slow3G: true, error: String(e).slice(0, 200) });
        console.log(`[${++done}/${total}] ${route.id} ${vp.id} slow3G ERROR ${e}`);
      }
    }
  }

  await browser.close();
  const out = {
    label: LABEL,
    timestamp: new Date().toISOString(),
    base: BASE,
    conditions: {
      viewports: VIEWPORTS, slow3G: SLOW3G,
      promoDismissed: true, ua: 'Chromium desktop UA at both widths (width-based media queries)',
      inlp: 'lab proxy — keystroke into first visible input (Event Timing durationThreshold=16)',
    },
    results,
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log(`\nwrote ${OUT} (${results.length} runs)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
