import {test, expect} from '@playwright/test';

/* مأموریت ۲۷ — تجربهٔ کامل نیمکت: نقشهٔ تعاملی ایران با مشاهده/انتخاب استادان واقعی،
   ماسکات شناور پایین صفحه، و سلامت اجزای Gamified کلاب.
   فقط‌خواندنی روی DB واقعی (re-run-safe)؛ هیچ دادهٔ نمایشی جعلی وجود ندارد. */

const base = process.env.TEST_BASE_URL || 'http://localhost:5173';
const fa = (v: number | string) => String(v).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

async function otpLogin(page, mobile) {
  await page.goto(`${base}/login`);
  await page.getByLabel('شماره موبایل', { exact: true }).fill(mobile);
  const response = page.waitForResponse((r) => r.url().includes('/auth/otp/request'));
  await page.getByRole('button', { name: 'ارسال کد تأیید' }).click();
  const otp = await (await response).json();
  const boxes = page.locator('.otp-boxes input');
  for (let i = 0; i < 5; i++) await boxes.nth(i).fill(otp.devCode[i]);
  await page.getByRole('button', { name: 'تأیید و ورود' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
}

test('M27/1 map → province selection → real teacher list → teacher profile page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/`);
  const api = await page.request.get(`${base}/api/teachers/distribution`);
  const data = await api.json();
  expect(api.ok()).toBeTruthy();
  expect(data.provinces.length).toBeGreaterThan(0);
  // هر استان شمار واقعی + شهرهای دارای استاد با مختصات مستند دارد (فهرست استادان جدا با صفحه‌بندی می‌آید)
  for (const p of data.provinces) {
    expect(p.count).toBeGreaterThan(0);
    expect(Array.isArray(p.cities)).toBeTruthy();
    for (const c of p.cities) expect([c.lat, c.lon]).not.toContain(undefined);
  }

  const section = page.locator('#teachers-map');
  await expect(section.locator('.nk-iran-map__svg')).toBeVisible();

  // مأموریت ۲۷ — رگرسیون نقص تاریخی: نشانگرها باید «داخل نقشه و قابل‌مشاهده» باشند
  // (در commit تاریخی lat/lon جابه‌جا شده بود و نشانگرها بیرون از viewBox می‌افتند)
  const svgBox = await section.locator('.nk-iran-map__svg').boundingBox();
  expect(svgBox).toBeTruthy();
  const markerBox = await section.locator('.nk-iran-map__marker').first().boundingBox();
  expect(markerBox).toBeTruthy();
  if (svgBox && markerBox) {
    const inside =
      markerBox.x >= svgBox.x - 2 && markerBox.y >= svgBox.y - 2 &&
      markerBox.x + markerBox.width <= svgBox.x + svgBox.width + 2 &&
      markerBox.y + markerBox.height <= svgBox.y + svgBox.height + 2;
    expect(inside, 'marker must render inside the map viewBox (not clipped)').toBe(true);
  }
  // شکل ایران نباید در شرق بریده شود: مسیر مرز بیرونی (merge توپولوژی) داخل کادر و پرعرض است
  const borderBox = await section.locator('.nk-iran-map__border').boundingBox();
  expect(borderBox).toBeTruthy();
  if (svgBox && borderBox) {
    expect(borderBox.x).toBeGreaterThanOrEqual(svgBox.x);
    expect(borderBox.x + borderBox.width).toBeLessThanOrEqual(svgBox.x + svgBox.width);
    expect(borderBox.width).toBeGreaterThan(svgBox.width * 0.85);
  }

  const target = data.provinces[0];
  const byArea = await (await page.request.get(`${base}/api/teachers/by-area?provinceId=${encodeURIComponent(target.id)}&limit=12&offset=0`)).json();
  expect(byArea.items.length).toBeGreaterThan(0);
  await section.locator('button.nk-iran-map__chip', { hasText: target.name }).click();
  const panel = section.locator('.nk-map-teachers');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(target.name);
  const cards = panel.locator('.nk-map-teacher');
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBe(byArea.items.length);
  // کارت نمونهٔ استاد: آواتار + امتیاز واقعی داخل کارت
  expect(await cards.locator('img.nk-map-teacher-card__avatar').count()).toBe(byArea.items.length);
  await expect(cards.first().locator('.nk-map-teacher-card__rating')).toContainText('★');
  // chip های دیگر هم همه استادان همان استان را می‌آورند (نمونه: دومین استان)
  const second = data.provinces[1];
  let listTeacher = byArea.items[0];
  if (second) {
    const secondByArea = await (await page.request.get(`${base}/api/teachers/by-area?provinceId=${encodeURIComponent(second.id)}&limit=12&offset=0`)).json();
    await section.locator('button.nk-iran-map__chip', { hasText: second.name }).click();
    await expect(panel).toContainText(second.name);
    expect(await panel.locator('.nk-map-teacher').count()).toBe(secondByArea.items.length);
    if (secondByArea.items.length > 0) listTeacher = secondByArea.items[0];
  }
  // انتخاب استاد → صفحهٔ واقعی پروفایل استاد
  await panel.locator('.nk-map-teacher', { hasText: listTeacher.name }).first().click();
  await page.waitForLoadState('load');
  await expect(page).not.toHaveURL(/\/$/);
  expect(page.url()).toContain(`/teachers/${listTeacher.id}`);
  const h1 = page.locator('h1');
  await expect(h1).toContainText(listTeacher.name.split(' ')[0]);
});

test('M27/2 floating bottom mascot: internal SVG rabbit, decorative, animated, respects reduced-motion', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/`);
  const float = page.locator('.nk-mascot-float');
  await expect(float).toBeVisible();
  // aria-hidden: تزئینی و بدون مزاحمت برای صفحه‌خوان
  expect(await float.getAttribute('aria-hidden')).toBe('true');
  // SVG داخلی ماسکات (نه ایموجی متنی): عنصر svg با نقاشی خرگوش (دو گوش بیضی)
  expect(await float.locator('svg').count()).toBeGreaterThan(0);
  expect(await float.locator('svg ellipse').count()).toBeGreaterThanOrEqual(2);
  const box = await float.boundingBox();
  expect(box).toBeTruthy();
  if (box) {
    // نزدیک لبهٔ پایین ویوپورت (۱۱۰ پیکسل آخر — با فاصلهٔ امن از پرومو/BottomNav) — «پایین صفحه»
    expect(box.y + box.height).toBeGreaterThan(900 - 110);
    expect(box.y + box.height).toBeLessThanOrEqual(900);
    // در لبهٔ سمت چپ RTL — مسیر scroll افقی ایجاد نمی‌کند
    expect(box.x).toBeGreaterThanOrEqual(0);
  }
  // انیمیشن transform-only با keyframes اختصاصی
  const anim = await float.locator('svg').evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toContain('nk-mascot-bob');
  // reduced-motion: انیمیشن خاموش و ماسکات ثابت می‌ماند (emulateMedia روی همان صفحه)
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload({ waitUntil: 'load' });
  await expect(float).toBeVisible();
  const staticAnim = await float.locator('svg').evaluate((el) => getComputedStyle(el).animationName);
  expect(staticAnim).toBe('none');
});

test('M27/3 club gamification visible on fresh DB: missions, medals, wheel, ranking sections', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await otpLogin(page, '09120000001');
  await page.goto(`${base}/panel/club`);
  // گردونهٔ شانس: قاب گردونه + دکمهٔ امتحان شانس واقعی (eligible یا پیام صادقانهٔ عدم واجد شرایطی)
  await expect(page.locator('.lc-wheel')).toBeVisible();
  const spinBtn = page.getByRole('button', { name: 'امتحان شانس ماهانه' });
  await expect(spinBtn).toBeVisible();
  // مأموریت‌ها: سکشن مأموریت‌های فعال در overview — حتی اگر خالی، Empty صادقانه
  await expect(page.getByRole('heading', { name: /مأموریت/ }).first()).toBeVisible();
  // تب مأموریت‌ها: لیست/Empty واقعی
  await page.getByRole('button', { name: 'مأموریت‌ها' }).first().click();
  await expect(page.getByRole('heading', { name: /مأموریت/ }).first()).toBeVisible();
  // مدال‌ها: تب «افتخارات» → کارت‌های واقعی مدال (B-A6/1 پوشش عمیق‌تر دارد)
  await page.getByRole('button', { name: 'افتخارات' }).first().click();
  await expect(page.locator('.lc-medals').first()).toBeVisible({ timeout: 10000 });
  // لیگ: تب «لیگ نیمکت» → فرم واقعی فیلتر + «نمایش لیگ»؛ پس از submit یکی از
  // حالت‌های صادقانهٔ مستند B-S9 ظاهر می‌شود (opt-in، Empty غیرفعال، یا رتبه‌بندی واقعی)
  await page.getByRole('button', { name: 'لیگ نیمکت' }).first().click();
  const leagueSection = page.locator('section.lc-card', { hasText: 'لیگ نیمکت' });
  await expect(leagueSection).toBeVisible({ timeout: 10000 });
  await expect(leagueSection.getByRole('button', { name: 'نمایش لیگ' })).toBeVisible();
  await leagueSection.getByRole('button', { name: 'نمایش لیگ' }).click();
  await expect(
    leagueSection.getByText(/هنوز به لیگ نپیوسته|از مدیریت غیرفعال|رتبهٔ شما|رتبه‌ای ندارید|وارد شوید/)
  ).toBeVisible({ timeout: 10000 });
  // بدون خطای 5xx
  const bad = [];
  page.on('response', (r) => { if (r.status() >= 500) bad.push(`${r.url()} → ${r.status()}`); });
  await page.waitForTimeout(400);
  expect(bad).toEqual([]);
});
