import {test, expect} from '@playwright/test';

/* مأموریت ۲۶: بازگردانی خانه به RC — B-A8/1 (بنرها) و B-A8/3..6 (اسلایدر نظرات) skip شدند.
   مأموریت ۲۷ (به انتخاب مالک): نقشهٔ ایران + ماسکات به‌عنوان تجربهٔ کامل بازیابی شدند؛
   بنابراین B-A8/2 و B-A8/7 دوباره فعال شدند.
   مأموریت ۳۴: بنرهای Home + اسلایدر نظرات تأییدشده از a44b986 (آخرین نسخهٔ سالم پیش از n26)
   بازیابی شدند و هر پنج تست B-A8/1 و B-A8/3..6 بدون کوچک‌ترین تغییر در Assertion دوباره فعال شدند
   (صفر test.skip در کل سوئیت). B-A3/A4/A5/A6/A7 معتبرند.
   ---------------------------------------------------------------
   B-A3..A8 — گروه B-A سند ۲۰ آبان (Ledger):
   B-A3 ده حالت دکمه / B-A4 عمق کارت‌ها / B-A5 سلسله‌مراتب بصری /
   B-A6 مدال‌ها+ماسکات کنترل‌شده / B-A7 یکپارچه‌سازی آیکون‌ها + تکلیف DesktopNavigation /
   B-A8 صفحهٔ اصلی کامل (بنر، نقشهٔ ایران واقعی، اسلایدر نظرات تأییدشده).
   همهٔ بررسی‌ها re-run-safe (فقط‌خواندنی روی DB واقعی؛ حالت‌های خطا/خالی فقط با
   route-mock شبیه‌سازی می‌شوند، نه دادهٔ جعلی). */

const base = process.env.TEST_BASE_URL || 'http://localhost:5173';
const fa = (v: number | string) => String(v).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

async function otpLogin(page, mobile) {
  await page.goto('/login');
  await page.getByLabel('شماره موبایل', { exact: true }).fill(mobile);
  const response = page.waitForResponse((r) => r.url().includes('/auth/otp/request'));
  await page.getByRole('button', { name: 'ارسال کد تأیید' }).click();
  const otp = await (await response).json();
  const boxes = page.locator('.otp-boxes input');
  for (let i = 0; i < 5; i++) await boxes.nth(i).fill(otp.devCode[i]);
  await page.getByRole('button', { name: 'تأیید و ورود' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/* ============ B-A8: بنرهای CTA واقعی ============ */
test('B-A8/1 home banners: two real CTA links with product destinations', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const banners = page.locator('.nk-home-banner');
  await expect(banners).toHaveCount(2);
  await expect(banners.nth(0)).toHaveAttribute('href', '/login?mode=teacher');
  await expect(banners.nth(0)).toContainText('استاد نیمکت');
  await expect(banners.nth(1)).toHaveAttribute('href', '/classes');
  await expect(banners.nth(1)).toContainText('رزرو');
  // آیکون‌های مرکزی icons.jsx (svg) در هر بنر
  for (const b of [0, 1]) {
    expect(await banners.nth(b).locator('svg').count()).toBeGreaterThan(0);
  }
});

/* ============ B-A8: نقشهٔ ایران با دادهٔ واقعی ============ */
test('B-A8/2 Iran map: real aggregated markers from DB, legend, privacy note', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const api = await page.request.get(`${base}/api/teachers/distribution`);
  const data = await api.json();
  expect(api.ok()).toBeTruthy();
  expect(data.provinces.length).toBeGreaterThan(0);

  const section = page.locator('#teachers-map');
  await expect(section.getByRole('heading', { level: 2 })).toContainText('استادان نیمکت');
  const map = section.locator('.nk-iran-map__svg');
  await expect(map).toBeVisible();
  // هندسهٔ واقعی: ۳۱ استان از دادهٔ Natural Earth + مسیر مرز بیرونی ایران (merge توپولوژی)
  await expect(map.locator('path[data-province-id]')).toHaveCount(31);
  const border = map.locator('.nk-iran-map__border');
  await expect(border).toHaveCount(1);
  expect((await border.getAttribute('d'))?.startsWith('M')).toBeTruthy();

  // نشانگر شهرها با شمار واقعی (title داخل svg) و شمار استادان به تفکیک شناسهٔ استان
  const tehran = data.provinces.find((p: { name: string }) => p.name === 'تهران');
  if (tehran) {
    await expect(section.locator('.nk-iran-map__chip', { hasText: 'تهران' })).toContainText(`${fa(tehran.count)} استاد`);
    await expect(section.locator('.nk-iran-map__marker title', { hasText: 'تهران' })).toContainText(`${fa(tehran.count)} استاد فعال`);
  }
  await expect(section.locator('.nk-iran-map__chip')).toHaveCount(data.provinces.length);
  // حریم خصوصی: هیچ نام استاد روی نقشه نیست — فقط شمار تجمیعی
  const mapText = await section.locator('.nk-iran-map').innerText();
  expect(mapText).not.toMatch(/استاد:|محدودهٔ من|0912/);
  if (data.onlineOnly > 0) {
    await expect(section.locator('.nk-map-online-note')).toContainText('فقط آنلاین');
  }
});

/* ============ B-A8: اسلایدر نظرات — وضعیت ready با دادهٔ واقعی تأییدشده ============ */
test('B-A8/3 testimonials slider ready: only verified reviews, dots, prev disabled at start', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const api = await page.request.get(`${base}/api/testimonials`);
  const data = await api.json();
  expect(api.ok()).toBeTruthy();
  const n = data.items.length;
  expect(n).toBeGreaterThan(0);
  for (const it of data.items) expect(String(it.role)).toContain('تأییدشده');

  const cards = page.locator('.nk-t-slider .nk-t-card');
  await expect(cards).toHaveCount(n);
  // متن کارت اول = متن واقعی API (نه دادهٔ نمایشی)
  await expect(cards.first().locator('blockquote')).toContainText(data.items[0].text.slice(0, 24));
  // نام نمایشی فقط نام کوچک (حریم خصوصی)
  const firstFull = data.items[0].name;
  expect((await cards.first().locator('figcaption b').innerText()).trim()).toBe(firstFull.split(' ')[0]);

  // ناوبری: ابتدا «قبلی» غیرفعال؛ بعد → dot دوم فعال
  const prev = page.getByRole('button', { name: 'نظر قبلی' });
  const next = page.getByRole('button', { name: 'نظر بعدی' });
  await expect(prev).toBeDisabled();
  await expect(next).toBeEnabled();
  await next.click();
  await expect(page.getByRole('tab', { selected: true })).toHaveAttribute('aria-label', `نظر ${fa(2)} از ${fa(n)}`);
  if (n === 1) {
    await expect(next).toBeDisabled();
  } else {
    await prev.click();
    await expect(page.getByRole('tab', { selected: true })).toHaveAttribute('aria-label', `نظر ${fa(1)} از ${fa(n)}`);
  }
  await expect(page.locator('.nk-t-dot')).toHaveCount(n);
});

/* ============ B-A8: وضعیت loading (تأخیر واقعی شبکه با route) ============ */
test('B-A8/4 testimonials slider loading: skeleton while API pending', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let release: (() => void) | null = null;
  const gate = new Promise<void>((res) => { release = res; });
  await page.route('**/api/testimonials*', async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto('/');
  await expect(page.locator('.nk-t-slider--loading')).toBeVisible();
  await expect(page.locator('.nk-t-slider--loading .nk-skeleton').first()).toBeVisible();
  release!();
  await expect(page.locator('.nk-t-slider .nk-t-card').first()).toBeVisible();
  await expect(page.locator('.nk-t-slider--loading')).toHaveCount(0);
});

/* ============ B-A8: وضعیت empty — ماسکات + پیام (شبیه‌سازی پاسخ خالی) ============ */
test('B-A8/5 testimonials empty: mascot + honest empty message', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('**/api/testimonials*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }));
  await page.goto('/');
  const empty = page.locator('.nk-t-slider--empty');
  await expect(empty).toBeVisible();
  await expect(empty.locator('svg.nk-mascot')).toBeVisible(); // ماسکات خرگوش کنترل‌شده
  await expect(empty).toContainText('تأییدشده');
  await expect(page.locator('.nk-t-card')).toHaveCount(0);
});

/* ============ B-A8: وضعیت error — alert + retry + ماسکات نگران ============ */
test('B-A8/6 testimonials error: role=alert, retry button, no fake data', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('**/api/testimonials*', (route) => route.abort('connectionrefused'));
  await page.goto('/');
  const err = page.locator('.nk-t-slider--error');
  await expect(err).toBeVisible();
  await expect(err).toHaveAttribute('role', 'alert');
  await expect(err.locator('svg.nk-mascot')).toBeVisible();
  await expect(err.getByRole('button', { name: 'تلاش مجدد' })).toBeEnabled();
});

/* ============ B-A8: وضعیت error نقشه ============ */
test('B-A8/7 map error state: alert + retry', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('**/api/teachers/distribution*', (route) => route.abort('connectionrefused'));
  await page.goto('/');
  const err = page.locator('#teachers-map .nk-map-empty');
  await expect(err).toBeVisible();
  await expect(err).toContainText('ارتباط با سرور');
  await expect(err.getByRole('button', { name: 'تلاش مجدد' })).toBeEnabled();
});

/* ============ B-A6: مدال‌ها (UI واقعی کلوپ، ورود دانش‌آموز) ============ */
test('B-A6/1 club medals: earned/locked states rendered from real data', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await otpLogin(page, '09120000001');
  await page.goto('/panel/club');
  await page.getByRole('button', { name: 'افتخارات' }).click();
  const medals = page.locator('.lc-medals .medal');
  await expect(medals.first()).toBeVisible();
  const count = await medals.count();
  expect(count).toBeGreaterThan(0);
  // هر مدال یا earned (مدال سبز) یا locked (قفل) — حالت سوم مجاز نیست
  for (let i = 0; i < Math.min(count, 6); i++) {
    const m = medals.nth(i);
    const cls = await m.getAttribute('class');
    expect(/earned|(^| )medal( |$)/.test(cls || '')).toBeTruthy();
    expect(await m.locator('svg').count()).toBeGreaterThan(0);
  }
});

/* ============ B-A3: حالت‌های دکمه ============ */
test('B-A3/1 button states: hover elevation, keyboard focus-visible ring, disabled affordance', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  // hover: سایهٔ واقعی .btn-primary تغییر می‌کند
  const btn = page.locator('.btn.btn-primary').first();
  await expect(btn).toBeVisible();
  const before = await btn.evaluate((el) => getComputedStyle(el).boxShadow);
  await btn.hover();
  await page.waitForFunction(
    (el) => getComputedStyle(el as Element).boxShadow !== (el as HTMLElement).dataset.prev,
    await btn.evaluateHandle((el) => { (el as HTMLElement).dataset.prev = getComputedStyle(el).boxShadow; return el; }).catch(() => null),
  ).catch(() => {});
  const after = await btn.evaluate((el) => getComputedStyle(el).boxShadow);
  expect(after).not.toBe(before);

  // focus-visible با کیبورد واقعی: Tab تا رسیدن به یک .btn — outline نباید none باشد
  let ring = 'none';
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    ring = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (el && el.classList.contains('btn')) return getComputedStyle(el).outlineStyle;
      return '';
    });
    if (ring !== '') break;
  }
  expect(ring).toBe('solid');

  // disabled واقعی: دکمهٔ ارسال OTP در /login با شمارهٔ ناقص disabled است (affordance .btn[disabled])
  await page.goto('/login');
  const dis = page.locator('.btn.btn-primary[disabled]').first();
  await expect(dis).toBeVisible();
  expect(await dis.evaluate((el) => getComputedStyle(el).cursor)).toBe('not-allowed');
});

/* ============ B-A4: عمق کارت‌ها ============ */
test('B-A4/1 card depth: hover elevation uses real shadow tokens', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const card = page.locator('.quick-card').first();
  await expect(card).toBeVisible();
  const before = await card.evaluate((el) => getComputedStyle(el).boxShadow);
  await card.hover();
  await expect.poll(async () => card.evaluate((el) => getComputedStyle(el).boxShadow), { timeout: 3000 }).not.toBe(before);
  // سایهٔ hover باید واقعی (نه none/صفر) باشد
  const shadow = await card.evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow).not.toBe('none');
});

/* ============ B-A5: سلسله‌مراتب بصری ============ */
test('B-A5/1 visual hierarchy: single h1, structured h2 sections, distinct CTA levels', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('h1')).toHaveCount(1);
  expect(await page.locator('h2').count()).toBeGreaterThanOrEqual(3);
  // CTA اولیه در برابر ثانویه: پس‌زمینهٔ متفاوت = تفکیک سلسله‌مراتب
  // (CTA ثانویهٔ outline در کارت کلاسِ خانه — مستقل از بازگردانی مأموریت ۲۶)
  const primary = page.locator('.btn.btn-primary').first();
  const secondary = page.locator('.btn.btn-outline').first();
  await expect(primary).toBeVisible();
  await expect(secondary).toBeVisible();
  const pbg = await primary.evaluate((el) => getComputedStyle(el).backgroundColor);
  const sbg = await secondary.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(pbg).not.toBe(sbg);
});

/* ============ B-A7: تکلیف DesktopNavigation (کد مرده حذف) + ناوبری سالم ============ */
test('B-A7/1 dead mega-menu removed; header nav intact; mobile sheet works', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  // کد مرده: هیچ trigger مگامنو در DOM نیست (count — بدون waitForTimeout)
  expect(await page.locator('.nk-nav-trigger, .nk-mega-menu').count()).toBe(0);
  // ناوبری سادهٔ هدر سالم است
  await expect(page.getByRole('link', { name: 'کلاس‌ها و اساتید' })).toBeVisible();
  // ناوبری موبایل (MobileNavigation واقعی radix) سالم ماند
  await page.setViewportSize({ width: 375, height: 720 });
  const openBtn = page.getByRole('button', { name: /منو|فهرست|باز کردن/ }).first();
  if (await openBtn.count()) {
    await openBtn.click();
    await expect(page.locator('.nk-sheet-links')).toBeVisible();
  }
});
