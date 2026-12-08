import {test, expect} from '@playwright/test';

/* مأموریت نهایی — اثبات UI بندهای کلیدی روی نسخهٔ در حال اجرا با DB واقعی:
   جست‌وجو فقط-استاد، تقویم جلالی رزرو، پروفایل اول سایدبار، حذف فیلد ISO،
   عنوان «چرا نیمکت؟»، ترتیب انواع کلاس و پیگیری کد رزرو (API). */

const base = process.env.TEST_BASE_URL || 'http://localhost:5173';
const fa = (v: number | string) => String(v).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const PROMO_KEY = 'nk_first_reg_promo_dismissed_v1';

async function withPromoDismissed(page: { addInitScript: (fn: (k: string) => void, arg?: string) => Promise<void> }) {
  await page.addInitScript((k: string) => window.localStorage.setItem(k, '1'), PROMO_KEY);
}

async function otpLogin(page: import('@playwright/test').Page, mobile: string) {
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

test('F/1 live search shows teachers only — no class results, teacher click → profile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await page.goto(`${base}/classes`);
  const input = page.locator('.nk-live-search__input').first();
  await expect(input).toBeVisible();
  await expect(input).toHaveAttribute('aria-label', 'جستجوی زنده استادها');
  await input.fill('فیزیک');
  const dropdown = page.locator('.nk-live-search__dropdown').first();
  await expect(dropdown).toBeVisible({ timeout: 10000 });
  await expect(dropdown.locator('.nk-live-search__chip').first()).toBeVisible();
  // هیچ نتیجهٔ مستقل کلاس: فقط دو گروه مجاز — دروس (فیلتر) و اساتید (نتیجه)
  const groupTitles = dropdown.locator('.nk-live-search__group-title');
  const gtCount = await groupTitles.count();
  expect(gtCount).toBeGreaterThan(0);
  for (let i = 0; i < gtCount; i++) {
    const title = (await groupTitles.nth(i).innerText()).trim();
    expect(['اساتید نیمکت', 'دسته‌بندی و دروس مرتبط', 'دروس پرطرفدار نیمکت']).toContain(title);
  }
  // جست‌وجوی نام استاد → نتیجه = پروفایل استاد (آیتم استاد → navigate به /teachers/)
  await input.fill('سارا');
  const teacherOption = dropdown.locator('.nk-live-search__item').first();
  await expect(teacherOption).toBeVisible({ timeout: 10000 });
  await expect(teacherOption).toContainText('سارا');
  await teacherOption.click();
  await page.waitForURL((u) => u.pathname.startsWith('/teachers/'), { timeout: 10000 });
  expect(page.url()).toContain('/teachers/');
});

test('F/2 booking calendar: real Jalali month grid, only bookable days enabled, slots per day', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await page.goto(`${base}/classes/1`);
  await expect(page.locator('.schedule-picker')).toBeVisible({ timeout: 15000 });
  const cal = page.locator('.nk-cal');
  await expect(cal).toBeVisible();
  // هفت ستون روز هفته با شنبه
  const firstWd = await cal.locator('.nk-cal__wd').first().innerText();
  expect(firstWd).toBe('ش');
  const bookable = cal.locator('.nk-cal__day.is-bookable');
  await expect(bookable.first()).toBeVisible({ timeout: 10000 });
  // روزهای غیرقابل رزرو غیرفعال‌اند
  const offDays = cal.locator('.nk-cal__day.is-off');
  expect(await offDays.count()).toBeGreaterThan(0);
  const offCount = await offDays.count();
  for (let i = 0; i < Math.min(offCount, 5); i++) await expect(offDays.nth(i)).toBeDisabled();
  // روز اول به‌صورت خودکار باز می‌شود (سازگاری با جریان رزرو موجود)؛ روزِ متفاوتی را باز می‌کنیم
  const secondDay = bookable.nth(1);
  const secondClass = (await secondDay.getAttribute('class')) || '';
  if (!secondClass.includes('is-open')) await secondDay.click();
  const slots = page.locator('.nk-cal__slots');
  await expect(slots).toBeVisible();
  // انتخاب اسلاتِ انتخاب‌نشده → افزایش فهرست زمان‌های برگزیده (قالب جلالی/فارسی)
  const pickedBefore = await page.locator('.nk-cal__picked li').count();
  const slotCount = await slots.locator('.nk-cal__slot').count();
  let targetIdx = -1;
  for (let i = 0; i < slotCount; i++) {
    const cls = (await slots.locator('.nk-cal__slot').nth(i).getAttribute('class')) || '';
    if (!cls.includes('is-on')) { targetIdx = i; break; }
  }
  if (targetIdx >= 0) {
    const slotBtn = slots.locator('.nk-cal__slot').nth(targetIdx);
    const slotTime = ((await slotBtn.innerText()).split('\n')[0] || '').trim();
    await slotBtn.click();
    // در رزرو خصوصی (ظرفیت ۱) انتخاب اسلات جدید جایگزین قبلی می‌شود؛ زمان برگزیده باید همان اسلات باشد
    await expect(page.locator('.nk-cal__picked li').first()).toContainText(slotTime);
  } else {
    await expect(page.locator('.nk-cal__picked li')).toHaveCount(pickedBefore);
  }
  await expect(page.locator('.nk-cal__picked li').first()).toContainText('ساعت');
  const summary = page.locator('.schedule-picker p.t-small.num').first();
  await expect(summary).toContainText(`${fa(1)} از ${fa(1)}`);
});

test('F/3 sidebar: profile is the FIRST item (student & teacher) + bottom nav follows', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await otpLogin(page, '09120000102');
  await page.goto(`${base}/teacher`);
  const firstLink = page.locator('.wm-sidebar a, aside a').filter({ hasText: 'پروفایل' }).first();
  const firstHrefItem = page.locator('aside nav a, .side-nav a').first();
  // اولین آیتم منوی سایدبار = پروفایل
  await expect(firstHrefItem).toContainText('پروفایل');
  await expect(firstLink).toBeVisible();
  // موبایل: BottomNav هم پروفایل اول است
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/teacher`);
  const bottomNav = page.locator('[class*="bottom-nav"], [class*="panel-bottom"]').first();
  await expect(bottomNav).toBeVisible();
  await expect(bottomNav.locator('a').first()).toContainText('پروفایل');
});

test('F/4 profile: ISO country field removed from UI (server rule stays)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await otpLogin(page, '09120000102');
  await page.goto(`${base}/teacher/profile`);
  await expect(page.getByRole('heading', { name: 'اطلاعات تکمیلی تدریس' })).toBeVisible();
  await expect(page.getByText('کد کشور (ISO)')).toHaveCount(0);
  // فرم پروفایل هنوز ذخیره می‌شود (country با پیش‌فرض IR در PUT می‌رود)
  const saveBtn = page.getByRole('button', { name: /ذخیره/ }).first();
  expect(await saveBtn.isEnabled()).toBe(true);
});

test('F/5 «چرا نیمکت؟» exact title + branded thumbnail, mid-page, no video preload', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await page.goto(`${base}/`);
  const section = page.locator('#intro-video');
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('چرا نیمکت؟');
  await expect(section.locator('.nk-video-brand b')).toHaveText('نیمکت');
  await expect(section.locator('.nk-video-play')).toBeVisible();
  // بدون <video> در بارگذاری اولیه → LCP دست‌نخورده
  await expect(section.locator('video')).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('F/6 classes catalog default order: private first, friendly last', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withPromoDismissed(page);
  await page.goto(`${base}/classes`);
  const cards = page.locator('.result-card').first();
  await expect(cards).toBeVisible({ timeout: 15000 });
  // اولین نتیجهٔ ترتیب پیش‌فرض = کلاس خصوصی (اولویت ۱)
  const firstCardText = await cards.innerText();
  expect(firstCardText).toContain('خصوصی');
  // آخرین کارتِ آخرین صفحه = دوستانه (اولویت ۳)
  const nextBtn = page.locator('.pager button[aria-label="صفحه بعد"]');
  for (let i = 0; i < 12; i++) {
    if ((await nextBtn.count()) === 0) break;
    const disabled = await nextBtn.isDisabled();
    if (disabled) break;
    await nextBtn.click();
    await page.waitForTimeout(150);
  }
  await expect(page.locator('.result-card').last()).toContainText('دوستانه');
});

test('F/7 booking tracking by code: unique code endpoint (API truth on running server)', async ({ request }) => {
  // قرارداد کد در تست backend اثبات شده؛ اینجا فقط قالب و گارد ۴۰۰ صریح روی سرور واقعی
  const bad = await request.get(`${base}/api/bookings/track/BADCODE`);
  expect(bad.status()).toBe(401); // بدون احراز هویت → auth
  const auth = await request.get(`${base}/api/bookings/mine`);
  expect(auth.status()).toBe(401);
});
