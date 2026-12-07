/* Soak test: 30 minutes, 5 concurrent workers, public GET endpoints.
   Samples backend RSS + latency + errors every cycle. Output: /tmp/soak-metrics.csv + summary. */
import http from 'node:http';
import fs from 'node:fs';

const BASE = process.env.SOAK_BASE || 'http://127.0.0.1:8002';
const PID = Number(process.env.SOAK_PID || 0);
const DURATION = Number(process.env.SOAK_SECONDS || 1800);
const CONC = Number(process.env.SOAK_CONC || 5);
const PATHS = ['/api/health', '/api/classes', '/api/blog', '/api/teachers', '/api/support/articles'];

function get(path) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const req = http.request(BASE + path, { method: 'GET' }, (res) => {
      res.resume();
      res.on('end', () => resolve({ ms: performance.now() - t0, code: res.statusCode }));
    });
    req.on('error', () => resolve({ ms: performance.now() - t0, code: 0 }));
    req.end();
  });
}

const rss = () => {
  try { const s = fs.readFileSync(`/proc/${PID}/status`, 'utf8'); return Number(/VmRSS:\s+(\d+)/.exec(s)[1]); } catch { return 0; }
};

let stop = false;
setTimeout(() => { stop = true; }, DURATION * 1000);

const counts = { total: 0, errors: 0, codes: {} };
const latencies = [];
const samples = [];
const csv = fs.createWriteStream('/tmp/soak-metrics.csv');
csv.write('t_s,rss_kb,mean_ms,max_ms,total,errs\n');
const t0 = Date.now();

async function worker() {
  while (!stop) {
    const p = PATHS[Math.floor(Math.random() * PATHS.length)];
    const r = await get(p);
    counts.total++;
    counts.codes[r.code] = (counts.codes[r.code] || 0) + 1;
    if (r.code === 0 || r.code >= 500) counts.errors++;
    latencies.push(r.ms);
    await new Promise((res) => setTimeout(res, 40 + Math.random() * 60));
  }
}

const workers = Array.from({ length: CONC }, worker);

const sampler = setInterval(() => {
  const t = Math.round((Date.now() - t0) / 1000);
  const recent = latencies.splice(-200);
  const mean = recent.length ? Math.round(recent.reduce((a, b) => a + b) / recent.length) : 0;
  const max = recent.length ? Math.round(Math.max(...recent)) : 0;
  const mem = rss();
  csv.write(`${t},${mem},${mean},${max},${counts.total},${counts.errors}\n`);
  samples.push({ t, rss: mem, mean, max });
}, 5000);

await Promise.all(workers);
clearInterval(sampler);
csv.end();
const all = [...latencies];
const pct = (p) => { const a = [...all].sort((x, y) => x - y); return a.length ? Math.round(a[Math.floor(a.length * p)]) : 0; };
console.log(JSON.stringify({
  duration_s: Math.round((Date.now() - t0) / 1000), total: counts.total, errors: counts.errors,
  codes: counts.codes, p50: pct(0.5), p95: pct(0.95), p99: pct(0.99),
  rss_start_kb: samples[0]?.rss, rss_end_kb: samples[samples.length - 1]?.rss,
  rss_max_kb: Math.max(...samples.map((s) => s.rss)), samples: samples.length,
}));
