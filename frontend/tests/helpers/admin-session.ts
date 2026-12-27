import fs from 'node:fs';
import path from 'node:path';
import {request as factory} from '@playwright/test';

// Development admin session for E2E specs.
//
// Rate-limit safety (Stage 6.7 final-blocker resolution):
// - The OTP limiter is per mobile (one code per 60 s, 5 per 15 min). A Playwright worker restart reruns
//   beforeAll/module state, which previously requested a fresh OTP for the same admin phone and produced 429.
// - The validated session is therefore persisted INSIDE the spec's disposable data directory
//   (NIMKAT_DATA_DIR). Any later call in the same spec, including after a worker restart, re-checks it with
//   GET /api/auth/me and reuses it only if the role is still admin. A new OTP is requested only when that check fails.
// - The file lives in the disposable database directory and is removed together with it by the isolated runner.
//   It is never written outside the disposable directory. Production rate limits are not changed.
const ADMIN_MOBILE = '09120000000';
let cached: {baseURL: string; state: any} | null = null;

function sessionFile(baseURL: string): string | null {
  const dir = process.env.NIMKAT_DATA_DIR;
  if (!dir || !path.isAbsolute(dir)) return null;
  return path.join(dir, `.e2e-admin-session-${Buffer.from(baseURL).toString('hex').slice(0, 24)}.json`);
}

function handle(api: any, state: any, user: any) {
  return {
    api,
    cookies: state.cookies,
    headers: {'X-CSRF-Token': state.cookies.find((c: any) => c.name === 'nk_csrf')!.value},
    user,
  };
}

export async function adminSession(baseURL: string) {
  const file = sessionFile(baseURL);
  // 1) Reuse a persisted session from this disposable database (no new OTP) if it is still an admin session.
  if (file && fs.existsSync(file)) {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    const api = await factory.newContext({baseURL, storageState: saved});
    const me = await (await api.get('/api/auth/me')).json();
    if (me.user?.role === 'admin') return handle(api, saved, me.user);
    await api.dispose();
  }
  // 2) In-memory reuse within the same worker.
  if (cached?.baseURL === baseURL) {
    const api = await factory.newContext({baseURL, storageState: cached.state});
    const me = await (await api.get('/api/auth/me')).json();
    if (me.user?.role === 'admin') return handle(api, cached.state, me.user);
    await api.dispose();
  }
  // 3) Exactly one OTP request for the admin phone, then persist the verified session.
  const api = await factory.newContext({baseURL});
  const response = await api.post('/api/auth/otp/request', {data: {mobile: ADMIN_MOBILE}});
  const otp = await response.json();
  if (!response.ok() || !otp.devCode) {
    await api.dispose();
    throw Error(`Disposable development admin OTP unavailable (${response.status()})`);
  }
  const verified = await api.post('/api/auth/otp/verify', {data: {mobile: ADMIN_MOBILE, code: otp.devCode}});
  if (!verified.ok()) {
    await api.dispose();
    throw Error('Development admin verification failed');
  }
  const me = await (await api.get('/api/auth/me')).json();
  if (me.user?.role !== 'admin') {
    await api.dispose();
    throw Error('The test account is not an administrator');
  }
  const state = await api.storageState();
  cached = {baseURL, state};
  if (file) fs.writeFileSync(file, JSON.stringify(state), {mode: 0o600});
  return handle(api, state, me.user);
}
