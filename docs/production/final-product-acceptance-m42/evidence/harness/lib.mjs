// M42 shared helpers — test-only harness (no product code)
export const BASE = process.env.M42_BASE || 'http://127.0.0.1:8000';
export const FE = process.env.M42_FE || 'http://127.0.0.1:5173';
export const DB = process.env.M42_DB || '/tmp/m42-data/nimkat.db';
export const now = () => new Date().toISOString();

export function jar() { return { cookies: {} }; }
export function storeCookies(j, res) {
  const sc = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of sc) {
    const [kv] = c.split(';');
    const i = kv.indexOf('=');
    j.cookies[kv.slice(0, i).trim()] = kv.slice(i + 1).trim();
  }
}
export const cookieHeader = j => Object.entries(j.cookies).map(([k, v]) => `${k}=${v}`).join('; ');

export async function api(method, path, { j, body, headers = {}, base = BASE } = {}) {
  const h = { ...headers };
  if (body !== undefined) h['content-type'] = 'application/json';
  if (j) {
    h['cookie'] = cookieHeader(j);
    if (j.cookies.nk_csrf) h['X-CSRF-Token'] = j.cookies.nk_csrf;
  }
  const t = process.hrtime.bigint();
  let res, err = null;
  try {
    res = await fetch(base + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined, redirect: 'manual', signal: AbortSignal.timeout(20000) });
  } catch (e) { err = e.name; }
  const ms = Number(process.hrtime.bigint() - t) / 1e6;
  if (err) return { status: 0, ms, err, json: null, text: '' };
  if (j) storeCookies(j, res);
  const text = await res.text().catch(() => '');
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, ms: Math.round(ms * 10) / 10, json, text, headers: Object.fromEntries(res.headers) };
}

export async function login(mobile, j = jar(), role) {
  const r1 = await api('POST', '/api/auth/otp/request', { j, body: { mobile } });
  const dev = r1.json && (r1.json.devCode || r1.json.code);
  if (!dev) return { ok: false, stage: 'request', r1 };
  const body = { mobile, code: dev };
  if (role) body.role = role;
  const r2 = await api('POST', '/api/auth/otp/verify', { j, body });
  return { ok: r2.status === 200, j, r1, r2, user: r2.json && r2.json.user };
}

export const K = () => 'm42' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function makeResult(id, title, env, steps = {}) {
  return { id, title, env, commit: 'af36cf9', at: now(), ...steps };
}
