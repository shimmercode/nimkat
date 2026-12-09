import {test,expect} from '@playwright/test';

/* B-A2 — پویایی بصری، موشن‌گرافیک و انیمیشن‌های UI (سند ۲۰ آبان، Ledger):
   پذیرش هفت‌معیاری با Browser API واقعی: document.getAnimations()، computed styles،
   PerformanceObserver (CLS)، جمع‌آوری خطاهای کنسول. بدون waitForTimeout شکننده؛
   همهٔ بررسی‌ها فقط‌خواندنی و re-run-safe. */

const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

const runningLongAnimations = (page) =>
  page.evaluate(() => document.getAnimations().filter((a) => {
    try {
      const d = a.effect?.getTiming?.().duration;
      return a.playState === 'running' && typeof d === 'number' && d >= 50;
    } catch { return false; }
  }).length);

async function trackConsoleIssues(page) {
  const issues = [];
  page.on('pageerror', (e) => issues.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') issues.push(`console.error: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 500) issues.push(`http ${r.status()}: ${r.url()}`); });
  return issues;
}

/* CLS via buffered PerformanceObserver, installed before any navigation */
async function installCLS(page) {
  await page.addInitScript(() => {
    (window).__cls = 0;
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) (window).__cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {}
  });
}

test('B-A2/A reduced-motion: content fully visible, decorative loops stopped, interactions healthy @320', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 860 });
  await page.goto('/');

  // nothing is hidden behind an unfinished animation: key content is opaque & visible
  await expect(page.getByRole('form', { name: 'جستجوی کلاس' })).toBeVisible();
  const video = page.getByTestId('intro-video-placeholder');
  await video.scrollIntoViewIfNeeded();
  await expect(video).toBeVisible();
  const op = await video.evaluate((el) => getComputedStyle(el).opacity);
  expect(Number(op)).toBeGreaterThan(0.99);

  // decorative infinite loop (student ring) is fully disabled, not just shortened
  const ring = page.locator('.student-avatar-ring').first();
  await expect(ring).toBeAttached();
  expect(await ring.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');

  // smooth scrolling is switched off per the reduced-motion contract
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');

  // no long-running animation anywhere in the document
  expect(await runningLongAnimations(page)).toBe(0);

  // interactions stay fully healthy under reduce: header live-search works end-to-end
  const searchBtn = page.locator('header.site-header button.btn-icon-round');
  await searchBtn.click();
  const liveInput = page.getByRole('combobox', { name: 'جستجوی زنده در هدر سایت' });
  await expect(liveInput).toBeVisible();
  const suggestions = page.waitForResponse((r) => r.url().includes('/api/search/suggestions') && r.status() === 200);
  await liveInput.fill('ریاضی');
  await suggestions;
  await expect(page.getByRole('option', { name: /درس ریاضی/ }).first()).toBeVisible({ timeout: 5000 });

  // bottom of a long page is reachable; no horizontal overflow
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('footer').first()).toBeAttached();
  expect(await noOverflow(page)).toBeTruthy();
});

test('B-A2/A reduced-motion: mobile sheet opens/uses/closes with no enter animation and no leftover overlay @390', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 860 });
  // پروموی خودکار MEHR05 یک [role=dialog] جداست و ممکن است وسط تست باز شود؛
  // کلید dismissal از قبل ست می‌شود تا شمارش leftover-overlay فقط مربوط به sheet منو باشد.
  await page.addInitScript((k: string) => window.localStorage.setItem(k, '1'), 'nk_first_reg_promo_dismissed_v1');
  await page.goto('/');
  await page.getByRole('button', { name: 'فهرست صفحات' }).click();
  const sheet = page.locator('[role="dialog"]');
  await expect(sheet).toBeVisible();
  // enter animation replaced by none (community.css reduced-motion contract)
  expect(await sheet.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  // content usable without motion
  await expect(sheet.getByRole('navigation', { name: 'فهرست موبایل' })).toBeVisible();
  await sheet.getByRole('button', { name: 'بستن فهرست' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator('.nk-menu-overlay')).toHaveCount(0);
});

test('B-A2/B normal motion: decorative loops run, smooth scroll on, route transition completes @1280', async ({ page }) => {
  // m34: پرومودال خودکار MEHR05 (تایمر ۴۵۰ms) ممکن است وسط شمارش leftover-dialog
  // باز شود — همان الگوی مستندشدهٔ تست بالایی (خط ۸۳–۸۵)؛ assertion دست‌نخورده.
  await page.addInitScript((k: string) => window.localStorage.setItem(k, '1'), 'nk_first_reg_promo_dismissed_v1');
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/');
  // hydration readiness: motion styles + React trees are live before we measure anything
  await expect(page.getByRole('form', { name: 'جستجوی کلاس' })).toBeVisible();
  await expect(page.locator('.student-avatar-ring').first()).toBeVisible();

  // the identity ring animation actually RUNS in normal mode (9s infinite loop)
  const ring = page.locator('.student-avatar-ring').first();
  await expect(ring).toBeAttached();
  const name = await ring.evaluate((el) => getComputedStyle(el).animationName);
  expect(name).toContain('nk-student-ring-spin');
  const dur = await ring.evaluate((el) => Number(getComputedStyle(el).animationDuration.replace('s', '')));
  expect(dur).toBeGreaterThan(5); // a real long-running loop (rank1 variant = 7.5s, base = 9s)
  expect(await runningLongAnimations(page)).toBeGreaterThanOrEqual(1);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('smooth');

  // note (audit finding): the radix DesktopNavigation mega-menu (nk-menu-enter) is
  // exported but NOT rendered by Header — dead code, asserted nowhere; the live
  // enter animation is the mobile sheet (nk-sheet-enter), verified below in normal mode.

  // mobile sheet: enter animation runs in normal mode (reduce-mode twin asserts 'none')
  await page.setViewportSize({ width: 390, height: 860 });
  await page.goto('/');
  await page.getByRole('button', { name: 'فهرست صفحات' }).click();
  const sheet = page.locator('[role="dialog"]');
  await expect(sheet).toBeVisible();
  expect(await sheet.evaluate((el) => getComputedStyle(el).animationName)).toBe('nk-sheet-enter');
  await sheet.getByRole('button', { name: 'بستن فهرست' }).click();
  await expect(sheet).toHaveCount(0);

  // back to desktop: route transition ends in the fully-opaque final state (never stuck at 0.92)
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/');
  await expect(page.getByRole('form', { name: 'جستجوی کلاس' })).toBeVisible();
  const magazine = page.locator('header.site-header').getByRole('link', { name: 'مجله' });
  await expect(magazine).toBeVisible();
  await magazine.click();
  await expect(page).toHaveURL(/\/blog/);
  await expect(page.locator('#nk-main')).toHaveCSS('opacity', '1');
});

test('B-A2/C button interaction: hover motion, keyboard focus-visible ring, disabled state, real request path @1280', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/login');
  const submit = page.getByRole('button', { name: 'ارسال کد تأیید' });
  await expect(submit).toBeDisabled(); // empty mobile → real disabled state, no motion

  // keyboard access + visible focus ring (a11y during motion)
  await page.getByLabel('شماره موبایل', { exact: true }).click();
  await page.keyboard.press('Shift+Tab'); // reach the submit button from the input
  const focused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || '');
  expect(focused.length).toBeGreaterThan(0);
  const ow = await page.evaluate(() => getComputedStyle(document.activeElement).outlineWidth);
  expect(ow).not.toBe('0px');

  // hover motion: the button's computed transform changes on hover (B-A3 hover layer, asserted for B-A2 integrity)
  const submitBtn = page.getByRole('button', { name: 'ارسال کد تأیید' });
  await expect(submitBtn).toBeDisabled();
  await page.getByLabel('شماره موبایل', { exact: true }).fill('09351234567');
  await expect(submitBtn).toBeEnabled(); // state change without needing animation
  const before = await submitBtn.evaluate((el) => getComputedStyle(el).transform);
  await submitBtn.hover();
  const after = await submitBtn.evaluate((el) => getComputedStyle(el).transform);
  expect(after).not.toBe(before);

  // press performs the real request exactly once (busy/disabled guard), then the flow advances
  let otpRequests = 0;
  page.on('request', (r) => { if (r.url().includes('/api/auth/otp/request')) otpRequests += 1; });
  await submitBtn.click();
  const boxes = page.locator('.otp-boxes input');
  await expect(boxes).toHaveCount(5);
  expect(otpRequests).toBe(1);
});

test('B-A2/D card hover: transform motion without layout shift or overflow @1280', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/');
  const card = page.locator('.quick-card').first();
  await card.scrollIntoViewIfNeeded();
  await expect(card).toBeVisible();
  const box = await card.boundingBox();
  const t0 = await card.evaluate((el) => getComputedStyle(el).transform);
  await card.hover();
  const t1 = await card.evaluate((el) => getComputedStyle(el).transform);
  expect(t1).not.toBe(t0); // motion happens on hover (transform-only by design — the visual box may lift)
  const box2 = await card.boundingBox();
  // layout must not reflow: the card's SIZE is untouched (transform cannot resize it)
  expect(Math.abs(box2.width - box.width)).toBeLessThan(0.5);
  expect(Math.abs(box2.height - box.height)).toBeLessThan(0.5);
  // the lift is small and purposeful, not a jump
  expect(Math.abs(box2.y - box.y)).toBeLessThan(8);
  expect(await noOverflow(page)).toBeTruthy();
});

test('B-A2/E dropdown open/close: Escape, no leftover overlay, re-open state clean @768', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto('/login');
  await page.getByLabel('شماره موبایل', { exact: true }).fill('09120000001');
  const response = page.waitForResponse((r) => r.url().includes('/auth/otp/request'));
  await page.getByRole('button', { name: 'ارسال کد تأیید' }).click();
  const otp = await (await response).json();
  const boxes = page.locator('.otp-boxes input');
  for (let i = 0; i < 5; i++) await boxes.nth(i).fill(otp.devCode[i]);
  await page.getByRole('button', { name: 'تأیید و ورود' }).click();
  await expect(page).not.toHaveURL(/\/login/);

  await page.goto('/');
  const pill = page.locator('header.site-header').getByRole('button', { name: 'کیف پول و موجودی حساب' });
  await expect(pill.locator('[data-testid="header-wallet-balance"]')).toContainText('تومان', { timeout: 10000 });
  await pill.click();
  const drop = page.getByRole('region', { name: 'جزئیات کیف پول' });
  await expect(drop).toBeVisible();
  // open state is fully opaque (no half-faded dropdown)
  expect(Number(await drop.evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(0.99);
  await page.keyboard.press('Escape');
  await expect(drop).toHaveCount(0);
  // re-open → clean state (no stuck animation residue)
  await pill.click();
  await expect(drop).toBeVisible();
  await pill.click();
  await expect(drop).toHaveCount(0);
  expect(await noOverflow(page)).toBeTruthy();
});

test('B-A2/F responsive sweep: motion surfaces usable with zero overflow @320/390/768/1440', async ({ page }) => {
  for (const [w, h] of [[320, 860], [390, 860], [768, 1000], [1440, 1000]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await expect(page.getByRole('form', { name: 'جستجوی کلاس' })).toBeVisible();
    expect(await noOverflow(page)).toBeTruthy();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.getByRole('form', { name: 'جستجوی کلاس' })).toBeVisible(); // scroll works, nothing captured
    // the interactive header stays usable at every size
    if (w <= 390) {
      await page.getByRole('button', { name: 'فهرست صفحات' }).click();
      await expect(page.locator('[role="dialog"]')).toBeVisible();
      await page.getByRole('button', { name: 'بستن فهرست' }).click();
    } else {
      await page.locator('header.site-header button.btn-icon-round').click();
      await expect(page.getByRole('combobox', { name: 'جستجوی زنده در هدر سایت' })).toBeVisible();
      await page.keyboard.press('Escape');
    }
  }
});

test('B-A2/G stability: zero console/pageerror/5xx across a real journey + CLS stays negligible', async ({ page }) => {
  installCLS(page);
  const issues = await trackConsoleIssues(page);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/');
  await expect(page.getByRole('form', { name: 'جستجوی کلاس' })).toBeVisible();
  await page.locator('header.site-header').getByRole('link', { name: 'کلاس‌ها و اساتید' }).click();
  await expect(page).toHaveURL(/\/classes/);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.goBack();
  await expect(page.getByRole('form', { name: 'جستجوی کلاس' })).toBeVisible();
  await page.goto('/login');
  await expect(page.getByLabel('شماره موبایل', { exact: true })).toBeVisible();

  const cls = await page.evaluate(() => (window).__cls ?? 0);
  expect(cls).toBeLessThan(0.1); // no perceptible layout shift across the journey
  expect(issues.filter((i) => !i.includes('/api/auth/otp/request'))).toEqual([]);
});
