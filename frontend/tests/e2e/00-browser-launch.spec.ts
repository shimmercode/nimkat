import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// Browser smoke: the Chromium executable launches headless, renders a page and closes.
// It needs no API and no fixtures. It runs first so launch problems are reported as launch problems.
// The screenshot goes to E2E_OUT (outside test-results/, which Playwright clears at the start of every run).
test('chromium launches headless, renders and closes', async ({ browser }) => {
  expect(browser.version()).toMatch(/^\d+\.\d+/);
  const page = await browser.newPage();
  await page.setContent('<h1>launch-ok</h1>');
  await expect(page.locator('h1')).toHaveText('launch-ok');
  const dir = process.env.E2E_OUT || 'test-results';
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'launch-smoke.png');
  await page.screenshot({ path: file, fullPage: true });
  expect(fs.statSync(file).size).toBeGreaterThan(1000);
  await page.close();
});
