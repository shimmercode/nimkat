/* Phased load + stress test against the isolated load instance.
   Measures RPS, latency percentiles, error rate, backend CPU% and RSS per phase. */
import http from 'node:http';
import fs from 'node:fs';

const BASE = process.env.LOAD_BASE || 'http://127.0.0.1:8003';
const PID = Number(process.env.LOAD_PID || 0);
const PATHS = ['/api/classes', '/api/teachers', '/api/blog', '/api/health'];
const PHASES = [10, 25, 50, 100, 150, 250];
const PHASE_SECONDS = Number(process.env.PHASE_SECONDS || 20);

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

const cpuSnapshot = () => {
  try {
    const s = fs.readFileSync(`/proc/${PID}/stat`, 'utf8').split(' ');
    return { t: Number(s[14]) + Number(s[15]), rss: Number(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${PID}/status`, 'utf8'))[1]) };
  } catch { return { t: 0, rss: 0 }; }
};
const report = [];
const all = [];

for (const conc of PHASES) {
  let stop = false;
  const timer = setTimeout(() => { stop = true; }, PHASE_SECONDS * 1000);
  let count = 0, errors = 0;
  const lat = [];
  const cpuA = cpuSnapshot();
  const wallA = Date.now();
  const worker = async () => {
    while (!stop) {
      const r = await get(PATHS[Math.floor(Math.random() * PATHS.length)]);
      count++;
      lat.push(r.ms);
      if (r.code === 0 || r.code >= 400) errors++;
    }
  };
  await Promise.all(Array.from({ length: conc }, worker));
  clearTimeout(timer);
  const cpuB = cpuSnapshot();
  const wall = (Date.now() - wallA) / 1000;
  const ticks = cpuB.t - cpuA.t;
  const cpuPercent = ticks / (100 * wall) * 100; // CLK_TCK=100
  const sorted = [...lat].sort((a, b) => a - b);
  const pct = (p) => sorted.length ? Math.round(sorted[Math.floor(sorted.length * p)]) : 0;
  const phase = {
    concurrency: conc,
    requests: count,
    rps: Math.round(count / wall),
    p50: pct(0.5), p95: pct(0.95), p99: pct(0.99),
    max: sorted.length ? Math.round(sorted[sorted.length - 1]) : 0,
    errorRatePct: Math.round(errors / Math.max(count, 1) * 1000) / 10,
    cpuPercent: Math.round(cpuPercent),
    rssKb: cpuB.rss,
    errors,
  };
  report.push(phase);
  all.push(...lat);
  console.error(JSON.stringify(phase));
}

const sorted = all.sort((a, b) => a - b);
console.log(JSON.stringify({ phases: report, overallP50: sorted[Math.floor(sorted.length * 0.5)], overallP99: sorted[Math.floor(sorted.length * 0.99)] }));
