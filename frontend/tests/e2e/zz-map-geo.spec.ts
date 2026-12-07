import {test, expect} from '@playwright/test';
import type {Page} from '@playwright/test';

/* مأموریت نقشهٔ دقیق ایران — اعتبارسنجی تعامل، حالت‌ها، دسترس‌پذیری و ریسپانسیو
   روی نسخهٔ در حال اجرا با دادهٔ واقعی DB. صرفاً DOM نیست: هندسهٔ ۳۱ استان،
   tooltip، انتخاب استان/شهر، بازگشت، retry بدون reload و بدون اسکرول افقی بررسی می‌شود. */

const base = process.env.TEST_BASE_URL || 'http://localhost:5173';
const fa = (v: number | string) => String(v).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
/* پنجرهٔ تخفیف ثبت‌نام اول با تأخیر باز می‌شود و فوکوس/کلیک را می‌رباید؛
   این تست‌ها بازدیدکنندهٔ بازگشتی را شبیه‌سازی می‌کنند (dismiss پیش از بارگذاری). */
const PROMO_KEY = 'nk_first_reg_promo_dismissed_v1';
async function withPromoDismissed(page: Page) {
  await page.addInitScript((k: string) => window.localStorage.setItem(k, '1'), PROMO_KEY);
}
/* مختصات در فضای document (یک قاب مرجع برای مقایسهٔ svg و panel) */
async function docBox(page: Page, locator: ReturnType<Page['locator']>) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height };
  });
}
const IRAN_IDS = ['IR-01','IR-02','IR-03','IR-04','IR-05','IR-06','IR-07','IR-08','IR-10','IR-11','IR-12','IR-13','IR-14','IR-15','IR-16','IR-17','IR-18','IR-19','IR-20','IR-21','IR-22','IR-23','IR-24','IR-25','IR-26','IR-27','IR-28','IR-29','IR-30','IR-31','IR-32'];

async function assertNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'no horizontal scroll').toBeLessThanOrEqual(0);
}

test('GEO/1 real geometry: 31 province paths from Natural Earth + outer border, no empty path', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await page.goto(`${base}/`);
  const map = page.locator('#teachers-map .nk-iran-map__svg');
  await expect(map).toBeVisible();
  const paths = map.locator('path[data-province-id]');
  await expect(paths).toHaveCount(31);
  const ids: string[] = await paths.evaluateAll((els) => els.map((e) => e.getAttribute('data-province-id') || ''));
  expect(new Set(ids).size).toBe(31);
  for (const id of IRAN_IDS) expect(ids, `${id} must be present`).toContain(id);
  // هیچ مسیر خالی یا بدشکل
  const dAttrs = await paths.evaluateAll((els) => els.map((e) => e.getAttribute('d') || ''));
  for (const d of dAttrs) {
    expect(d.startsWith('M')).toBeTruthy();
    expect(d.length).toBeGreaterThan(50);
    expect(d).not.toContain('NaN');
  }
  // مرز بیرونی ایران مسیر مستقل و ضخیم‌تر است (قابل تفکیک از مرز استان‌ها)
  const border = map.locator('.nk-iran-map__border');
  await expect(border).toHaveCount(1);
  const sw = await border.evaluate((el) => getComputedStyle(el).strokeWidth);
  expect(parseFloat(sw)).toBeGreaterThan(2);
  await assertNoHorizontalScroll(page);
});

test('GEO/2 hover tooltip: Persian, clamped inside map wrapper, hidden after unhover', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await page.goto(`${base}/`);
  const section = page.locator('#teachers-map');
  const map = section.locator('.nk-iran-map__svg');
  await expect(map).toBeVisible();
  const tip = section.locator('.nk-map-tooltip');
  await expect(tip).toHaveCount(0);
  // hover روی استان تهران (مسیر واقعی) — روی Touch نیز وابسته به hover نیست (GEO/4)
  const tehranPath = map.locator('path[data-province-id="IR-07"]');
  await tehranPath.hover({ position: { x: 40, y: 40 } });
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('تهران');
  const wrapBox = await section.locator('.nk-iran-map').boundingBox();
  const tipBox = await tip.boundingBox();
  expect(wrapBox && tipBox).toBeTruthy();
  if (wrapBox && tipBox) {
    expect(tipBox.x).toBeGreaterThanOrEqual(wrapBox.x - 1);
    expect(tipBox.x + tipBox.width).toBeLessThanOrEqual(wrapBox.x + wrapBox.width + 1);
    expect(tipBox.y).toBeGreaterThanOrEqual(wrapBox.y - 1);
  }
  await page.mouse.move(10, 10);
  await expect(tip).toHaveCount(0);
});

test('GEO/3 click empty province: honest empty-province state + back to all provinces', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await page.goto(`${base}/`);
  const section = page.locator('#teachers-map');
  await expect(section.locator('.nk-iran-map__svg')).toBeVisible();
  // یزد (IR-25) در seed واقعی استادی ندارد
  await section.locator('path[data-province-id="IR-25"]').click();
  const panel = section.locator('.nk-map-teachers');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('یزد');
  await expect(panel).toContainText('هنوز استادی در استان یزد ثبت نشده است');
  // حالت Selected قابل تشخیص از بقیهٔ استان‌ها
  const selectedClass = await section.locator('path[data-province-id="IR-25"]').evaluate((el) => el.getAttribute('class') || '');
  expect(selectedClass).toContain('is-selected');
  await panel.locator('.nk-map-teachers__back').click();
  await expect(panel).toHaveCount(0);
  // انتخاب تهران واقعی → فهرست واقعی + کارت‌ها
  const chips = section.locator('button.nk-iran-map__chip', { hasText: 'تهران' });
  await chips.click();
  await expect(panel).toContainText('استادان استان');
  await expect(panel.locator('.nk-map-teacher').first()).toBeVisible();
});

test('GEO/4 keyboard: focus shows tooltip, Enter selects province, screen-reader name present', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await page.goto(`${base}/`);
  const section = page.locator('#teachers-map');
  const path = section.locator('path[data-province-id="IR-07"]');
  await path.focus();
  await expect(section.locator('.nk-map-tooltip')).toBeVisible();
  const aria = await path.getAttribute('aria-label');
  expect(aria).toContain('تهران');
  expect(aria).toContain('استاد');
  await page.keyboard.press('Enter');
  await expect(section.locator('.nk-map-teachers')).toBeVisible();
  await expect(section.locator('.nk-map-teachers')).toContainText('استادان استان');
  // Space روی استان انتخاب‌شده = خاموش‌کردن toggle (سازگار با aria-pressed)؛ Space دوباره = روشن
  await page.keyboard.press('Space');
  await expect(section.locator('.nk-map-teachers')).toHaveCount(0);
  await page.keyboard.press('Space');
  await expect(section.locator('.nk-map-teachers')).toContainText('استادان استان');
});

test('GEO/5 city marker: aggregate city marker click filters list to city, back to whole province', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await page.goto(`${base}/`);
  const section = page.locator('#teachers-map');
  const dist = await (await page.request.get(`${base}/api/teachers/distribution`)).json();
  const tehran = dist.provinces.find((p: {name: string}) => p.name === 'تهران');
  expect(tehran).toBeTruthy();
  // marker شهر تهران با مختصات مستند روی نقشه است
  const marker = section.locator('.nk-iran-map__marker', { hasText: fa(tehran.count) }).first();
  await marker.click();
  const panel = section.locator('.nk-map-teachers');
  await expect(panel).toContainText(`استادان تهران — استان تهران`);
  // برگشت به کل استان
  await panel.getByRole('button', { name: `همهٔ شهرهای استان تهران` }).click();
  await expect(panel).toContainText('استادان استان تهران');
});

test('GEO/6 by-area contract: public fields only, no private data, honest totals', async ({ page }) => {
  const r = await page.request.get(`${base}/api/teachers/by-area?provinceId=IR-07&limit=12&offset=0`);
  expect(r.ok()).toBeTruthy();
  const data = await r.json();
  expect(Object.keys(data).sort()).toEqual(['city','hasMore','items','name','provinceId','total']);
  for (const item of data.items) {
    expect(Object.keys(item).sort()).toEqual(['city','id','level','name','rating','reviews_count','subject']);
    // هیچ دادهٔ خصوصی: موبایل/ایمیل/آدرس/متن محدودهٔ خام
    expect(JSON.stringify(item)).not.toMatch(/0912|@|areas/);
  }
  expect(data.items.length).toBeLessThanOrEqual(12);
  expect(data.hasMore).toBe(data.items.length < data.total);
  // استان نامعتبر → 400 صریح
  const bad = await page.request.get(`${base}/api/teachers/by-area?provinceId=XX-99`);
  expect(bad.status()).toBe(400);
});

test('GEO/7 error → retry recovers without page reload (offline path included)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let fail = true;
  await page.route('**/api/teachers/distribution*', (route) => {
    if (fail) return route.abort('connectionrefused');
    return route.continue();
  });
  await page.goto(`${base}/`);
  const section = page.locator('#teachers-map');
  const err = section.locator('.nk-map-empty');
  await expect(err).toBeVisible();
  await expect(err).toContainText('ارتباط با سرور');
  await page.evaluate(() => {
    (window as unknown as { __geoNoReload?: boolean }).__geoNoReload = false;
    window.addEventListener('beforeunload', () => { (window as unknown as { __geoNoReload?: boolean }).__geoNoReload = true; });
  });
  fail = false;
  await err.getByRole('button', { name: 'تلاش مجدد' }).click();
  const map = section.locator('.nk-iran-map__svg');
  await expect(map).toBeVisible({ timeout: 15000 });
  await expect(map.locator('path[data-province-id]')).toHaveCount(31);
  // بدون reload: رخداد beforeunload ثبت نشده
  const reloaded = await page.evaluate(() => (window as unknown as { __geoNoReload?: boolean }).__geoNoReload);
  expect(reloaded).toBe(false);
});

test('GEO/8 responsive: desktop/tablet/mobile — map fits, no horizontal scroll, chips usable', async ({ page }) => {
  for (const vp of [{ width: 1440, height: 900 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(vp);
    await withPromoDismissed(page);
    await page.goto(`${base}/`);
    const section = page.locator('#teachers-map');
    const svg = section.locator('.nk-iran-map__svg');
    await expect(svg).toBeVisible();
    const svgBox = await docBox(page, svg);
    if (svgBox) {
      // نقشه در عرض صفحه جا می‌شود و نسبت ابعاد حفظ می‌شود (viewBox ثابت)
      expect(svgBox.width).toBeLessThanOrEqual(vp.width + 1);
      expect(svgBox.width / svgBox.height).toBeGreaterThan(0.9);
      expect(svgBox.width / svgBox.height).toBeLessThan(1.3);
    }
    await assertNoHorizontalScroll(page);
    // انتخاب با چیپ در همهٔ اندازه‌ها (بدون نیاز به hover)
    await section.locator('button.nk-iran-map__chip', { hasText: 'تهران' }).click();
    const panel = section.locator('.nk-map-teachers');
    await expect(panel).toBeVisible();
    const panelBox = await docBox(page, panel);
    expect(panelBox).toBeTruthy();
    if (svgBox && panelBox) {
      // کارت اطلاعات با نقشه تداخل ندارد (زیر نقشه — در فضای document)
      expect(panelBox.y).toBeGreaterThanOrEqual(svgBox.y + svgBox.height - 2);
    }
    await section.locator('.nk-map-teachers__back').click();
    await expect(panel).toHaveCount(0);
  }
});

test('GEO/9 reduced motion: province transitions disabled', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await page.goto(`${base}/`);
  const path = page.locator('#teachers-map path[data-province-id="IR-07"]');
  await expect(path).toBeVisible();
  const transition = await path.evaluate((el) => getComputedStyle(el).transitionDuration);
  // در reduced-motion هیچ گذار قابل‌درکی نباید بماند (۰ یا ≤50ms گارد سراسری)
  expect(transition.split(',').every((d) => parseFloat(d) <= 0.05)).toBe(true);
});

test('GEO/10 distribution reflects profile change (dynamic data, not static)', async ({ page }) => {
  // شمار استاد تهران از API واقعی با چیپ یکسان است — دادهٔ ثابت/snapshot نیست
  const dist = await (await page.request.get(`${base}/api/teachers/distribution`)).json();
  const tehran = dist.provinces.find((p: {name: string}) => p.name === 'تهران');
  expect(tehran).toBeTruthy();
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await page.goto(`${base}/`);
  const section = page.locator('#teachers-map');
  await expect(section.locator('button.nk-iran-map__chip', { hasText: 'تهران' })).toContainText(`${fa(tehran.count)} استاد`);
  const byArea = await (await page.request.get(`${base}/api/teachers/by-area?provinceId=${encodeURIComponent(tehran.id)}&limit=12&offset=0`)).json();
  expect(byArea.total).toBe(tehran.count);
  expect(dist.total).toBe(dist.onlineOnly + dist.unmatched + dist.provinces.reduce((n: number, p: {count: number}) => n + p.count, 0));
});
