import { test, expect } from '@playwright/test';
import { adminSession } from '../helpers/admin-session';

// Harness self-test (API only, no browser). Proves the OTP-safety property the E2E suite relies on:
// after the first admin login, a freshly loaded helper instance (what a Playwright worker restart produces)
// reuses the persisted session. If it requested another OTP, the per-phone cooldown would return 429 and this would fail.
test('admin session is requested once and reused by a fresh helper instance (no second OTP)', async ({ baseURL }) => {
  const base = baseURL || 'http://localhost:5173';
  const first = await adminSession(base);
  expect(first.user.role).toBe('admin');
  await first.api.dispose();

  // Fresh module instance = empty in-memory cache, as after a worker restart.
  const fresh = (await import(`../helpers/admin-session.ts?restart=${Date.now()}`)) as typeof import('../helpers/admin-session');
  const second = await fresh.adminSession(base);
  expect(second.user.role).toBe('admin');
  await second.api.dispose();
});
