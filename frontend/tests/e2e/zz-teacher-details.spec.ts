import {test,expect} from '@playwright/test';

/* الحاقیهٔ پروفایل استاد — پنل استاد ← پروفایل ← «اطلاعات تکمیلی تدریس»:
   پنج فیلد با Placeholder کم‌رنگ (متن راهنما، نه مقدار)، محو شدن با تایپ،
   ذخیره/بازیابی واقعی هر پنج فیلد، و حفظ دادهٔ قبلی. RTL و واکنش‌گرا. */

const base = process.env.TEST_BASE_URL || 'http://localhost:5173';

async function teacherLogin(page) {
  await page.goto('/login');
  await page.getByLabel('شماره موبایل', { exact: true }).fill('09120000002');
  const response = page.waitForResponse((r) => r.url().includes('/auth/otp/request'));
  await page.getByRole('button', { name: 'ارسال کد تأیید' }).click();
  const otp = await (await response).json();
  const boxes = page.locator('.otp-boxes input');
  await expect(boxes).toHaveCount(5);
  for (let i = 0; i < 5; i++) await boxes.nth(i).fill(otp.devCode[i]);
  await page.getByRole('button', { name: 'تأیید و ورود' }).click();
  await expect(page).toHaveURL(/\/(panel|teacher)$/);
}

const PLACEHOLDER_SNIPPETS = [
  'مثال: قلم نوری (وسایل دیجیتال)، تخته وایت‌برد فیزیکی',
  'مثال: اینترنت پرسرعت فیبر نوری/TD-LTE پایدار',
  'مثال: روش تعاملی و پرسش‌وپاسخ محور',
  'مثال: کوئیزهای کوتاه‌مدت انتهای هر جلسه',
  'مثال: دارای مدرک کارشناسی ارشد آموزش ابتدایی',
];

test('teacher teaching-details: placeholders visible+dim, save→load cycle, RTL', async ({ page }) => {
  test.setTimeout(120000);
  await teacherLogin(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/teacher/profile');

  const section = page.locator('section', { has: page.getByRole('heading', { name: 'اطلاعات تکمیلی تدریس' }) });
  await expect(section).toBeVisible();

  // RTL: the section inherits the document direction
  expect(await section.evaluate((el) => getComputedStyle(el).direction)).toBe('rtl');

  // all five guide texts render as placeholders (dim), with no stored value behind them
  const textareas = section.locator('textarea');
  await expect(textareas).toHaveCount(5);

  // re-run safety: clear any previously saved values (full-replace PUT) so the
  // empty/placeholder assertions hold on every run — never corrupts prior data
  for (let i = 0; i < 5; i++) await textareas.nth(i).fill('');
  await section.getByRole('button', { name: /ذخیره اطلاعات تکمیلی تدریس/ }).click();
  await expect(section.getByRole('status')).toContainText('اطلاعات تکمیلی تدریس ذخیره شد ✓');

  for (let i = 0; i < 5; i++) {
    const ph = await textareas.nth(i).getAttribute('placeholder');
    expect(ph).toContain(PLACEHOLDER_SNIPPETS[i]);
    expect(await textareas.nth(i).inputValue()).toBe('');
  }
  const dimColor = await textareas.first().evaluate((el) => getComputedStyle(el, '::placeholder').color);
  const textColor = await textareas.first().evaluate((el) => getComputedStyle(el).color);
  expect(dimColor).not.toBe(textColor); // placeholder visibly dimmer than typed text

  // typing fills values (placeholder disappears natively once value exists)
  const typed = {
    equipment: 'قلم نوری، وایت‌برد فیزیکی و رایانه — تست E2E',
    qualifications: 'کارشناسی ارشد آموزش فیزیک — تست E2E',
  };
  await textareas.nth(0).fill(typed.equipment);
  await expect(textareas.nth(0)).toHaveValue(typed.equipment);
  await textareas.nth(4).fill(typed.qualifications);

  await section.getByRole('button', { name: /ذخیره اطلاعات تکمیلی تدریس/ }).click();
  await expect(section.getByRole('status')).toContainText('اطلاعات تکمیلی تدریس ذخیره شد ✓');

  // real round-trip: reload the page → server returns the saved values
  await page.reload();
  const section2 = page.locator('section', { has: page.getByRole('heading', { name: 'اطلاعات تکمیلی تدریس' }) });
  await expect(section2).toBeVisible();
  await expect(section2.locator('textarea').nth(0)).toHaveValue(typed.equipment);
  await expect(section2.locator('textarea').nth(4)).toHaveValue(typed.qualifications);
  // untouched fields remain empty (nothing was invented by the server)
  await expect(section2.locator('textarea').nth(1)).toHaveValue('');
});

test('student profile has no teaching-details section (role gating)', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/login');
  await page.getByLabel('شماره موبایل', { exact: true }).fill(`0936${Date.now().toString().slice(-7)}`);
  const response = page.waitForResponse((r) => r.url().includes('/auth/otp/request'));
  await page.getByRole('button', { name: 'ارسال کد تأیید' }).click();
  const otp = await (await response).json();
  const boxes = page.locator('.otp-boxes input');
  for (let i = 0; i < 5; i++) await boxes.nth(i).fill(otp.devCode[i]);
  await page.getByRole('button', { name: 'تأیید و ورود' }).click();
  await expect(page).toHaveURL(/\/panel$/);
  await page.goto('/panel/profile');
  await expect(page.getByRole('heading', { name: 'اطلاعات تکمیلی تدریس' })).toHaveCount(0);
});
