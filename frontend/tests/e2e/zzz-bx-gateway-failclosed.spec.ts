import {test, expect, request as pwRequest} from '@playwright/test';

/* B-X6 (سند ۲۰ آبان) — گارد داخلی درگاه پرداخت: fail-closed صریح.
   این فایل آگاهانه «zzz» نام‌گذاری شده تا آلفابتیکی آخرین فایل سوئیت باشد:
   خاموش‌سازی ذخیره‌شدهٔ درگاه (version>0) مسیر درگاه توسعهٔ mock را برای همیشه
   روی همین DB می‌بندد؛ پس فقط پس از تمام تست‌های شارژکنندهٔ کیف اجرا می‌شود.
   اتصال به درگاه واقعی خارج از محدوده است (BLOCKED-EXTERNAL؛ مجوز مالک لازم). */

const base = process.env.TEST_BASE_URL || 'http://localhost:5173';

async function apiLogin(mobile: string, role = 'student') {
  const api = await pwRequest.newContext({baseURL: base});
  const otp = await (await api.post('/api/auth/otp/request', {data: {mobile}})).json();
  expect(otp.devCode).toBeTruthy();
  expect((await api.post('/api/auth/otp/verify', {data: {mobile, code: otp.devCode, role}})).ok()).toBeTruthy();
  const cookies = (await api.storageState()).cookies;
  return {api, headers: {'X-CSRF-Token': cookies.find((c) => c.name === 'nk_csrf')!.value}};
}

const hex = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

test('B-X6/1 payment gateway fail-closed once admin saved a disabled config (explicit 503, never a fake success)', async () => {
  const admin = await apiLogin('09120000000', 'admin');
  const integrations = await (await admin.api.get('/api/admin/integrations')).json();
  const payment = integrations.services.find((x: { service: string }) => x.service === 'payment');
  expect(payment?.config?.enabled).toBe(false);
  // ذخیرهٔ واقعی تنظیمات خاموش با قفل نسخه → از این پس fail-closed الزامی است
  const save = await admin.api.put('/api/admin/integrations/payment', {
    headers: admin.headers,
    data: {version: payment.version, config: {enabled: false, provider: 'zarinpal', sandbox: true}},
  });
  expect(save.ok(), await save.text()).toBeTruthy();
  // اکنون هیچ پرداخت درگاهی موفق جعل نمی‌شود: ۵۰۳ صریح با پیام دقیق محصول
  const s = await apiLogin('09120000001');
  const pay = await s.api.post('/api/wallet/charge', {headers: s.headers, data: {amount: 100000, idempotencyKey: hex().slice(0, 32)}});
  expect(pay.status()).toBe(503);
  const body = await pay.json();
  expect(String(body.error)).toContain('درگاه پرداخت فعال نیست');
  expect(String(body.error)).toContain('هیچ مبلغی برداشت یا رزروی تأیید نشد');
});
