/**
 * Nimkat load test — isolated lab only (synthetic seed data, local servers).
 * No external services, no new dependencies: plain node fetch.
 *
 * Usage:
 *   node perf/load-test.mjs [baseUrl] [levelsCSV] [durationSec]
 *   node perf/load-test.mjs http://localhost:5173 10,50,100,250 12
 *
 * Scenarios per virtual user (mission §8):
 *   - public reads: home SSR, /api/classes, /api/teachers/distribution,
 *     /api/search/suggestions (search/map), /api/testimonials
 *   - booking: POST /api/bookings/quote (idempotent price quote, synthetic data)
 *   - dashboard (authed): OTP login (dev seed), GET /api/panel/overview,
 *     GET /api/bookings/mine
 * Reported per level: RPS, P50/P95/P99 (ms), errors, timeouts, per-scenario
 * latencies, host CPU/mem. LOCAL LAB numbers — NOT Render capacity.
 */
import fs from 'node:fs';

const BASE = (process.argv[2] || 'http://localhost:5173').replace(/\/$/, '');
const LEVELS = (process.argv[3] || '10,50,100,250').split(',').map(Number);
const DURATION = Number(process.argv[4] || 12);
const TIMEOUT_MS = 10_000;
const PHONE = '09120000000';
const DEV_CODE = '123456';

let authCookie = '';
async function login() {
  const post = async (path, body) => {
    const r = await fetch(`${BASE}/api${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const sc = (r.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]);
    return { r, sc, json: await r.json().catch(() => ({})) };
  };
  const a = await post('/auth/otp/request', { mobile: PHONE });
  if (!a.r.ok || !a.json.devCode) throw new Error(`otp request failed: ${a.r.status} ${JSON.stringify(a.json).slice(0, 120)}`);
  const b = await post('/auth/otp/verify', { mobile: PHONE, code: a.json.devCode });
  if (!b.r.ok) throw new Error(`otp verify failed: ${b.r.status}`);
  authCookie = b.sc.join('; ');
  console.log('authed cookie:', authCookie ? 'yes' : 'NO');
}

const PUB = [
  { id: 'home', path: '/' },
  { id: 'api:classes', path: '/api/classes' },
  { id: 'api:distribution', path: '/api/teachers/distribution' },
  { id: 'api:suggest', path: '/api/search/suggestions?q=%D8%B1%DB%8C%D8%A7%D8%B6%DB%8C' },
  { id: 'api:testimonials', path: '/api/testimonials' },
];
const AUTH = [
  { id: 'api:quote', path: '/api/bookings/quote', method: 'POST', body: { classId: 1, sessions: 4, people: 1 } },
  { id: 'api:panel', path: '/api/panel/overview', auth: true },
  { id: 'api:mine', path: '/api/bookings/mine', auth: true },
];

const stats = {};
function sampleHost() {
  try {
    const st = fs.readFileSync('/proc/stat', 'utf8').split('\n')[0].split(/\s+/).slice(1).map(Number);
    const idle = st[3] + (st[4] || 0);
    const total = st.reduce((a, b) => a + b, 0);
    stats.cpuPct = Math.round((1 - (idle - (stats._idle ?? idle)) / Math.max(1, total - (stats._total ?? total))) * 100);
    stats._idle = idle; stats._total = total;
    const mem = fs.readFileSync('/proc/meminfo', 'utf8');
    stats.memAvailMb = Math.round(Number(mem.match(/MemAvailable:\s+(\d+)/)?.[1] || 0) / 1024);
  } catch {}
}

async function one(t) {
  const t0 = performance.now();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    const headers = { ...(t.auth ? { cookie: authCookie } : {}) };
    if (t.method === 'POST') headers['content-type'] = 'application/json';
    const res = await fetch(BASE + t.path, {
      method: t.method || 'GET',
      headers,
      body: t.method === 'POST' ? JSON.stringify(t.body) : undefined,
      signal: ctrl.signal,
    });
    await res.arrayBuffer();
    clearTimeout(timer);
    return { ms: performance.now() - t0, err: res.status >= 500 ? '5xx' : (res.status === 401 && t.auth ? '401' : null) };
  } catch (e) {
    return { ms: performance.now() - t0, err: e?.name === 'AbortError' ? 'timeout' : 'net' };
  }
}

function pct(sorted, p) {
  if (!sorted.length) return null;
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]);
}

async function phase(concurrency, mix) {
  const lat = [];
  const byPath = {};
  const errors = { timeout: 0, net: 0, '5xx': 0, '401': 0 };
  let stop = false;
  sampleHost();
  const t0 = Date.now();
  const workers = Array.from({ length: concurrency }, async (_, wi) => {
    let i = wi;
    while (!stop) {
      const t = mix[i++ % mix.length];
      const r = await one(t);
      lat.push(r.ms);
      (byPath[t.id] ??= []).push(r.ms);
      if (r.err) errors[r.err] = (errors[r.err] || 0) + 1;
    }
  });
  await new Promise((r) => setTimeout(r, DURATION * 1000));
  stop = true;
  await Promise.all(workers);
  const wall = (Date.now() - t0) / 1000;
  sampleHost();
  const sorted = [...lat].sort((a, b) => a - b);
  const errCount = Object.values(errors).reduce((a, b) => a + b, 0);
  return {
    concurrency,
    durationSec: wall,
    requests: lat.length,
    rps: Math.round(lat.length / wall),
    p50: pct(sorted, 50),
    p95: pct(sorted, 95),
    p99: pct(sorted, 99),
    max: Math.round(sorted[sorted.length - 1] || 0),
    errors,
    errorRate: Number((errCount / Math.max(1, lat.length)).toFixed(4)),
    timeoutRate: Number((errors.timeout / Math.max(1, lat.length)).toFixed(4)),
    hostCpuPct: stats.cpuPct,
    hostMemAvailMb: stats.memAvailMb,
    byPath: Object.fromEntries(Object.entries(byPath).map(([k, v]) => {
      const s = [...v].sort((a, b) => a - b);
      return [k, { n: v.length, p50: pct(s, 50), p95: pct(s, 95) }];
    })),
  };
}

const os = await import('node:os');
await login();
const MIX = [...PUB, ...AUTH];
console.log(`load-test base=${BASE} levels=${LEVELS.join(',')} duration=${DURATION}s each`);
const results = [];
for (const c of LEVELS) {
  const r = await phase(c, MIX);
  results.push(r);
  console.log(`L${c}: rps=${r.rps} p50=${r.p50}ms p95=${r.p95}ms p99=${r.p99}ms err=${(r.errorRate * 100).toFixed(2)}% timeout=${(r.timeoutRate * 100).toFixed(2)}% cpu=${r.hostCpuPct}% mem=${r.hostMemAvailMb}MB n=${r.requests}`);
  await new Promise((res) => setTimeout(res, 2000));
}
const out = {
  base: BASE,
  timestamp: new Date().toISOString(),
  durationSec: DURATION,
  mix: [...PUB, ...AUTH].map((t) => `${t.method || 'GET'} ${t.path}${t.auth ? ' (authed)' : ''}`),
  sandbox: { cpus: os.cpus().length, totalMemMb: Math.round(os.totalmem() / 1048576) },
  results,
};
fs.writeFileSync('perf/load-test-results.json', JSON.stringify(out, null, 1));
console.log('wrote perf/load-test-results.json');
