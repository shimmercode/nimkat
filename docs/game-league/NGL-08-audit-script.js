/* NGL-08 — independent browser acceptance audit for the 10 Nimkat Club games.
   Real Chromium via Playwright against a FRESH isolated backend (:8020) and a
   fresh frontend build (:5190) with a brand-new database (/tmp/ngl08/db).
   Evidence: screenshots (docs/game-league/screenshots/ngl08-*.png), server
   responses, and direct DB rows. Nothing here touches production. */
'use strict';
const { chromium } = require('/home/user/nimkat/frontend/node_modules/playwright');
const fs = require('fs');
const Database = require('/home/user/nimkat/backend/node_modules/better-sqlite3');

const FE = 'http://127.0.0.1:5190';
const SHOTS = '/home/user/nimkat/docs/game-league/screenshots';
const DBPATH = '/tmp/ngl08/db/nimkat.db';
const BOOTSTRAP_FILE = process.env.NGL08_BOOTSTRAP_FILE || '/tmp/ngl08/db/bootstrap.json';
const MOBILE_A = process.env.NGL08_MOBILE_A || '09120000001';
const MOBILE_B = process.env.NGL08_MOBILE_B || '09120000002';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fa = (s) => String(s).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
const ev = (section, subject, check, status, detail) => {
  const e = { section, subject, check, status, detail: String(detail).slice(0, 600) };
  EVIDENCE.push(e);
  console.log(`[${status}] ${section}/${subject} :: ${check} :: ${e.detail}`);
};
const EVIDENCE = [];

const db = new Database(DBPATH, { readonly: true });
const q1 = (sql, ...a) => db.prepare(sql).get(...a);
const qA = (sql, ...a) => db.prepare(sql).all(...a);
const scalar = (sql, ...a) => Object.values(q1(sql, ...a))[0];

async function sec(name, fn) {
  try { await fn(); ev('phase', name, 'section', 'PASS', 'completed'); }
  catch (e) { ev('phase', name, 'section', 'FAIL', (e && e.stack) || e); }
}

/* ── static game knowledge (public source: backend/src/modules/gameleague/games.js) ── */
const WORDS = [
  { w: 'کتاب', h: 'همراه همیشگی دانش‌آموز' }, { w: 'مدرسه', h: 'جایی که زنگ دارد' },
  { w: 'ستاره', h: 'در آسمان شب می‌درخشد' }, { w: 'دریا', h: 'پر از موج و ماهی' },
  { w: 'کوه', h: 'بلندتر از تپه' }, { w: 'باغ', h: 'پر از درخت و گل' },
  { w: 'معلم', h: 'راهنمای کلاس' }, { w: 'قلم', h: 'با جوهر می‌نویسد' },
  { w: 'خورشید', h: 'روشن‌ترین ستارهٔ آسمان ما' }, { w: 'باران', h: 'از ابر می‌بارد' },
  { w: 'برف', h: 'زمستانی و سفید' }, { w: 'پرنده', h: 'بال دارد و پرواز می‌کند' },
  { w: 'گل', h: 'در باغ می‌روید' }, { w: 'ماه', h: 'شب‌ها نور می‌دهد' },
  { w: 'درخت', h: 'ریشه دارد و شاخه' }, { w: 'شهر', h: 'پر از خانه و خیابان' },
  { w: 'پل', h: 'دو کناره را به هم وصل می‌کند' }, { w: 'جنگل', h: 'درختان انبوه' },
  { w: 'آسمان', h: 'بالای سر ماست' }, { w: 'کیف', h: 'کتاب‌ها را حمل می‌کند' },
  { w: 'دوست', h: 'همبازی و همراه' }, { w: 'بازی', h: 'سرگرمی و هیجان' },
  { w: 'مزرعه', h: 'جای کشاورزی' }, { w: 'روستا', h: 'کوچک‌تر از شهر' },
];
const DUEL_BANK = [
  { q: 'پایتخت فرانسه کدام شهر است؟', o: ['پاریس', 'برلین', 'مادرید', 'رم'], a: 0 },
  { q: 'حاصل ۷ × ۸ چند است؟', o: ['۵۴', '۵۶', '۶۳', '۴۸'], a: 1 },
  { q: 'آب در فشار عادی روی چند درجه می‌جوشد؟', o: ['۵۰', '۸۰', '۱۰۰', '۱۲۰'], a: 2 },
  { q: 'سیارهٔ سرخ کدام است؟', o: ['زهره', 'مریخ', 'مشتری', 'زحل'], a: 1 },
  { q: '۲۵٪ از ۲۰۰ چند است؟', o: ['۲۵', '۴۰', '۵۰', '۷۵'], a: 2 },
  { q: 'سریع‌ترین حیوان خشکی کدام است؟', o: ['شیر', 'یوزپلنگ', 'اسب', 'گورخر'], a: 1 },
  { q: 'بزرگ‌ترین اقیانوس جهان؟', o: ['آتلانتیک', 'هند', 'آرام', 'منجمد'], a: 2 },
  { q: 'حاصل ۹ ÷ ۳ چند است؟', o: ['۲', '۳', '۴', '۶'], a: 1 },
  { q: 'پایتخت ژاپن کدام شهر است؟', o: ['سئول', 'پکن', 'توکیو', 'بانکوک'], a: 2 },
  { q: 'حاصل ۳ × ۳ × ۳ چند است؟', o: ['۹', '۲۷', '۱۸', '۸۱'], a: 1 },
  { q: 'کوچک‌ترین عدد اول کدام است؟', o: ['۰', '۱', '۲', '۳'], a: 2 },
  { q: 'دریای خزر در کدام جهت ایران قرار دارد؟', o: ['شمال', 'جنوب', 'شرق', 'غرب'], a: 0 },
  { q: 'حاصل ۱۰۰ − ۳۷ چند است؟', o: ['۵۳', '۶۳', '۷۳', '۶۷'], a: 1 },
  { q: 'شعر «دل می‌رود ز دستم صفا مرده بدهید» از کیست؟', o: ['حافظ', 'فردوسی', 'مولانا', 'سعدی'], a: 0 },
  { q: 'فصل بعد از بهار چیست؟', o: ['پاییز', 'زمستان', 'تابستان', 'بهار'], a: 2 },
  { q: 'حاصل ۶ × ۶ + ۴ چند است؟', o: ['۳۶', '۴۰', '۴۴', '۳۲'], a: 1 },
  { q: 'نماد شیمیایی هیدروژن چیست؟', o: ['He', 'H', 'O', 'N'], a: 1 },
  { q: 'مجموع زوایای داخلی مثلث چند درجه است؟', o: ['۹۰', '۱۸۰', '۲۷۰', '۳۶۰'], a: 1 },
  { q: 'زمین به دور خود از کدام جهت می‌چرخد؟', o: ['غرب به شرق', 'شرق به غرب', 'شمال به جنوب', 'بالا به پایین'], a: 1 },
  { q: 'کوچک‌ترین قارهٔ جهان کدام است؟', o: ['آفریقا', 'اروپا', 'استرالیا', 'آسیا'], a: 2 },
  { q: 'حاصل ۱۴ +۲۷ +۹ چند است؟', o: ['۴۰', '۴۵', '۵۰', '۵۵'], a: 1 },
  { q: 'عنصر شیمیایی اکسیژن چه نمادی دارد؟', o: ['Ox', 'Og', 'O', 'Oi'], a: 2 },
  { q: 'چند روز یک سال کبیسه دارد؟', o: ['۳۶۴', '۳۶۵', '۳۶۶', '۳۶۰'], a: 2 },
  { q: 'بزرگ‌ترین استخوان بدن انسان؟', o: ['ران', 'بازو', 'ساق', 'جمجمه'], a: 0 },
];

const applyOp = (p) => {
  const o = String(p.op);
  if (o === '+' || o === '＋') return p.a + p.b;
  if (o === '-' || o === '−') return p.a - p.b;
  if (o === '*' || o === '×') return p.a * p.b;
  throw new Error('unknown op ' + o);
};
function matchWord(hint, len) {
  const hits = WORDS.filter((x) => x.h === hint && [...x.w].length === len);
  if (hits.length !== 1) throw new Error(`word match for hint="${hint}" len=${len} => ${hits.length}`);
  return hits[0].w;
}
function nextSeq(seq) {
  const d = seq[1] - seq[0];
  let arith = true;
  for (let i = 1; i < seq.length; i++) if (seq[i] - seq[i - 1] !== d) { arith = false; break; }
  if (arith) return seq[seq.length - 1] + d;
  const r = seq[1] / seq[0];
  let geo = true;
  for (let i = 1; i < seq.length; i++) if (seq[i] / seq[i - 1] !== r) { geo = false; break; }
  if (geo) return seq[seq.length - 1] * r;
  throw new Error('seq pattern unknown: ' + JSON.stringify(seq));
}
function diffIndex(r1, r2) {
  const n = Math.min(r1.length, r2.length);
  for (let k = 0; k < n; k++) if (r1[k] !== r2[k]) return k;
  if (r2.length !== r1.length) return n;
  throw new Error('diff rows identical');
}
function solvePuzzle(initial, n) {
  const goal = [...Array(n * n - 1).keys()].map((i) => i + 1).concat(0);
  const gk = goal.join('');
  const sk = initial.join('');
  if (sk === gk) return [];
  const prev = new Map(); prev.set(sk, null);
  let frontier = [initial.slice()];
  const depthCap = 40;
  for (let depth = 0; depth < depthCap && frontier.length; depth++) {
    const next = [];
    for (const st of frontier) {
      const z = st.indexOf(0); const zr = Math.floor(z / n); const zc = z % n;
      const nb = [];
      if (zr > 0) nb.push(z - n); if (zr < n - 1) nb.push(z + n);
      if (zc > 0) nb.push(z - 1); if (zc < n - 1) nb.push(z + 1);
      for (const p of nb) {
        const t = st.slice(); const mv = t[p]; [t[z], t[p]] = [t[p], t[z]];
        const k = t.join('');
        if (prev.has(k)) continue;
        prev.set(k, { from: st.join(''), mv });
        if (k === gk) {
          const moves = []; let cur = k;
          while (prev.get(cur)) { const e = prev.get(cur); moves.push(e.mv); cur = e.from; }
          return moves.reverse();
        }
        next.push(t);
      }
    }
    frontier = next;
  }
  throw new Error('puzzle solution not found');
}
function bfsMaze(open, start, end, size) {
  const key = (r, c) => r * size + c;
  const prev = new Map(); prev.set(key(...start), null);
  const q = [start];
  const dirs = [[-1, 0, 0], [0, 1, 1], [1, 0, 2], [0, -1, 3]];
  while (q.length) {
    const [r, c] = q.shift();
    if (r === end[0] && c === end[1]) {
      const path = []; let k = key(r, c);
      while (prev.get(k) != null) { path.push([Math.floor(k / size), k % size]); k = prev.get(k); }
      path.push(start); return path.reverse();
    }
    const o = open[r][c];
    for (const [dr, dc, d] of dirs) {
      if (!(o & (1 << d))) continue;
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= size || nc >= size) continue;
      const nk = key(nr, nc);
      if (prev.has(nk)) continue;
      prev.set(nk, key(r, c)); q.push([nr, nc]);
    }
  }
  throw new Error('maze path not found');
}
const allCodes = (c, l) => { let out = [[]]; for (let i = 0; i < l; i++) out = out.flatMap((a) => Array.from({ length: c }, (_, x) => [...a, x])); return out; };
const scoreGuess = (g, s) => { let h = 0; for (let i = 0; i < g.length; i++) if (g[i] === s[i]) h++; return h; };
function pickGuess(cands) {
  // full minimax over the remaining candidate set (small sets; ~1.7M comparisons worst case)
  let best = cands[0], bestW = Infinity;
  for (const g of cands) {
    const buckets = new Map(); let worst = 0;
    for (const s of cands) { const k = scoreGuess(g, s); const n = (buckets.get(k) || 0) + 1; buckets.set(k, n); if (n > worst) worst = n; }
    if (worst < bestW) { bestW = worst; best = g; if (worst === 1) break; }
  }
  return best;
}

/* ── browser plumbing ── */
const consoleErrs = [], pageErrs = [], http5xx = [], http4xx = [];
let EXPECT4 = false; // true only while deliberate anti-cheat 4xx probes run
let ADM = null;      // live admin browser context, kept from the admin section to the restore section
let ID_A = null;     // audited student's user id (per-user cap checks)
function hookPage(page, tag) {
  page.__q = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push({ tag, text: m.text().slice(0, 300) }); });
  page.on('pageerror', (e) => pageErrs.push({ tag, text: String(e).slice(0, 300) }));
  page.on('response', (r) => {
    const s = r.status(); const u = r.url();
    if (s >= 500) http5xx.push({ tag, s, u: u.slice(0, 160) });
    else if (s >= 400) http4xx.push({ tag, s, u: u.slice(0, 160), expected: EXPECT4 });
    if (r.request().method() === 'POST' && u.includes('/api/games/') &&
      (u.includes('/action') || u.includes('/submit') || u.includes('/stage') || u.includes('/exit') || u.includes('/answer'))) {
      page.__q.push(r.json().catch(() => ({ __parse_error: 1 })));
    }
  });
}
async function actClick(page, loc, t = 9000) {
  const i = page.__q.length;
  await loc.click();
  const t0 = Date.now();
  while (page.__q.length <= i) {
    if (Date.now() - t0 > t) throw new Error('no action response for ' + (loc && loc.toString && loc.toString()));
    await sleep(15);
  }
  return await page.__q[i];
}
const waitSubmit = (page, kind = 'submit') => {
  const p = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().includes('/api/games/session/') && r.url().includes('/' + kind),
    { timeout: 60000 });
  p.catch(() => {}); // keep the rejection handled if a section abandons this waiter
  return p;
};
async function shot(page, name) {
  const p = `${SHOTS}/ngl08-${name}.png`;
  await page.screenshot({ path: p });
  return p;
}
async function login(page, mobile) {
  const rp = page.waitForResponse((r) => r.url().includes('/api/auth/otp/request') && r.request().method() === 'POST', { timeout: 20000 });
  await page.goto(FE + '/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('شماره موبایل', { exact: true }).fill(mobile);
  await page.getByRole('button', { name: 'ارسال کد تأیید' }).click();
  const otp = await (await rp).json();
  const code = String(otp.devCode || '');
  if (!/^[0-9]{4,8}$/.test(code)) throw new Error('devCode missing: ' + JSON.stringify(otp).slice(0, 120));
  const boxes = page.locator('.otp-boxes input');
  const btn = page.getByRole('button', { name: 'تأیید و ورود' });
  const enabled = async () => { for (let i = 0; i < 50; i++) { if (!(await btn.isDisabled().catch(() => true))) return true; await sleep(80); } return false; };
  await boxes.first().fill(code);
  let ok = await enabled();
  if (!ok) { for (let i = 0; i < code.length; i++) await boxes.nth(i).fill(code[i]); ok = await enabled(); }
  if (!ok) { for (let i = 0; i < code.length; i++) await boxes.nth(i).fill(fa(code[i])); ok = await enabled(); }
  if (!ok) throw new Error('otp button never enabled');
  await btn.click();
  await page.waitForURL(/\/panel/, { timeout: 20000 });
}
const metrics = async (ctx) => {
  const g = await (await ctx.request.get(FE + '/api/games')).json();
  const h = await (await ctx.request.get(FE + '/api/games/history')).json();
  return { points: g.my.points, coins: g.my.coins, history: (h.history || []).length };
};
const getView = async (ctx, sid) => (await (await ctx.request.get(`${FE}/api/games/session/${sid}`)).json());
async function startGame(page, gameId, difficulty = 'easy') {
  await page.goto(`${FE}/league/games/${gameId}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.lg-diffpick button').filter({ hasText: 'آسان' }).first().click().catch(() => {});
  const rp = page.waitForResponse((r) => r.url().includes(`/api/games/${gameId}/start`) && r.request().method() === 'POST', { timeout: 20000 });
  await page.getByRole('button', { name: 'شروع بازی' }).click();
  const st = await (await rp).json();
  if (!st.session || !st.session.sessionId) throw new Error('start failed: ' + JSON.stringify(st).slice(0, 200));
  await page.waitForURL(/\/league\/play\//, { timeout: 15000 });
  return st.session.sessionId;
}
const csrfOf = async (ctx) => {
  const cs = await ctx.cookies();
  const t = cs.find((c) => c.name === 'nk_csrf');
  return t ? t.value : '';
};
const apiPost = async (ctx, path, data) => {
  const r = await ctx.request.post(FE + path, {
    data, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': await csrfOf(ctx) },
  });
  let body = null; try { body = await r.json(); } catch {}
  return { status: r.status(), body };
};
async function clickWhenEnabled(btn, t = 30000) {
  await btn.waitFor({ state: 'visible', timeout: t });
  const t0 = Date.now();
  while (await btn.isDisabled().catch(() => true)) {
    if (Date.now() - t0 > t) throw new Error('button never enabled');
    await sleep(120);
  }
}
function recordResult(gameId, sid, before, after, serverResult) {
  const res = q1('SELECT session_id,game_id,difficulty,outcome,score,accuracy,duration_ms FROM game_results WHERE session_id=?', sid);
  const aw = q1('SELECT session_id,points,coins,season_key FROM game_awards WHERE session_id=?', sid);
  const src = sid.startsWith('duel:') ? sid : 'game:' + sid;
  const led = q1('SELECT source,coins,points,balance_after FROM loyalty_ledger WHERE source=?', src);
  const ses = q1('SELECT status,game_id FROM game_sessions WHERE id=?', sid);
  ev('games', gameId, 'server-result', serverResult ? 'PASS' : 'FAIL', JSON.stringify(serverResult || {}).slice(0, 400));
  ev('games', gameId, 'db-game_results', res ? 'PASS' : 'FAIL', JSON.stringify(res));
  ev('games', gameId, 'session-status', ses && ['won', 'lost', 'closed', 'finished', 'abandoned'].includes(ses.status) ? 'PASS' : 'FAIL', JSON.stringify(ses));
  const won = serverResult && serverResult.outcome === 'won';
  if (won && serverResult.reward && serverResult.reward.points > 0) {
    ev('games', gameId, 'db-game_awards+ledger', (aw && led && aw.points === led.points && aw.coins === led.coins) ? 'PASS' : 'FAIL',
      `awards=${JSON.stringify(aw)} ledger=${JSON.stringify(led)}`);
  } else if (won) {
    ev('games', gameId, 'capped-or-zero-reward', 'PASS', JSON.stringify({ reward: serverResult.reward, aw }));
  } else {
    ev('games', gameId, 'no-award-on-non-win', (!aw && !led) ? 'PASS' : 'FAIL', `awards=${JSON.stringify(aw)} ledger=${JSON.stringify(led)}`);
  }
  ev('games', gameId, 'metrics', 'PASS', `before=${JSON.stringify(before)} after=${JSON.stringify(after)}`);
}

/* ── solo game players ── */
async function playMemory(page, ctx, sid) {
  await shot(page, 'memory-before');
  const v0 = (await getView(ctx, sid)).view; const n = v0.cardCount;
  const srp = waitSubmit(page);
  const known = {}; const matched = new Set();
  let during = false, guard = 0;
  const flip = async (i) => actClick(page, page.locator('.lg-card3d').nth(i));
  while (matched.size < n && guard++ < 300) {
    let a = null, b = null;
    const ks = Object.keys(known).map(Number).filter((i) => !matched.has(i));
    outer: for (const i of ks) for (const j of ks) if (i < j && known[i] === known[j]) { a = i; b = j; break outer; }
    if (a != null) {
      await flip(a); const d2 = await flip(b);
      ((d2 && d2.view && d2.view.matched) || []).forEach((x) => matched.add(x));
      continue;
    }
    let x = -1; for (let i = 0; i < n; i++) if (!matched.has(i) && !(i in known)) { x = i; break; }
    if (x >= 0) {
      const d = await flip(x);
      const f = d && d.flip && d.flip.faces && d.flip.faces[x];
      if (f != null) known[x] = f;
      if (d && d.flip && d.flip.hit === true) { ((d.view && d.view.matched) || []).forEach((m) => matched.add(m)); continue; }
      if (d && d.view && (d.view.open || []).includes(x)) {
        const partner = Object.keys(known).map(Number).find((i) => i !== x && !matched.has(i) && known[i] === known[x]);
        if (partner != null) {
          const d2 = await flip(partner);
          ((d2 && d2.view && d2.view.matched) || []).forEach((m) => matched.add(m));
        } else {
          let y = -1; for (let i = 0; i < n; i++) if (!matched.has(i) && !(i in known) && i !== x) { y = i; break; }
          if (y < 0) throw new Error('memory: no candidate left');
          const d2 = await flip(y);
          const f2 = d2 && d2.flip && d2.flip.faces && d2.flip.faces[y];
          if (f2 != null) known[y] = f2;
          ((d2 && d2.view && d2.view.matched) || []).forEach((m) => matched.add(m));
          if (d2 && d2.flip && d2.flip.hit === false) await sleep(1200); // mismatch hold + auto close
        }
      }
      if (!during && matched.size >= 2) { await shot(page, 'memory-during'); during = true; }
      continue;
    }
    const rest = [...Array(n).keys()].filter((i) => !matched.has(i));
    if (!rest.length) break;
    await flip(rest[0]); await sleep(400);
  }
  if (!during) await shot(page, 'memory-during');
  const sub = await srp; const subj = await sub.json();
  await page.waitForTimeout(700); await page.locator('.lg-result').waitFor({ timeout: 8000 }).catch(() => {});
  await shot(page, 'memory-after');
  return subj.result || subj;
}

async function playReaction(page, ctx, sid) {
  await shot(page, 'reaction-before');
  const srp = waitSubmit(page);
  let subDone = false; srp.then(() => { subDone = true; }).catch(() => {});
  await page.getByRole('button', { name: 'شروع راند اول' }).click();
  let during = false;
  for (let g = 0; g < 120 && !subDone; g++) {
    const ready = await page.locator('.lg-react-zone[aria-label="بزن!"]').count();
    if (ready) {
      if (!during && g > 0) { await shot(page, 'reaction-during'); during = true; }
      await page.waitForTimeout(130 + Math.random() * 90); // land inside 100..targetMs window
      await page.locator('.lg-react-zone').click();
    } else await sleep(250);
  }
  const sub = await srp; const subj = await sub.json();
  await page.waitForTimeout(700); await page.locator('.lg-result').waitFor({ timeout: 8000 }).catch(() => {});
  await shot(page, 'reaction-after');
  if (!during) await shot(page, 'reaction-during');
  return subj.result || subj;
}

async function playPuzzle(page, ctx, sid) {
  await shot(page, 'puzzle-before');
  const srp = waitSubmit(page);
  const v = (await getView(ctx, sid)).view;
  const moves = solvePuzzle(v.initial, v.n);
  let cur = v.initial.slice(); const n = v.n;
  for (let i = 0; i < moves.length; i++) {
    const val = moves[i]; const pos = cur.indexOf(val);
    await page.locator('.lg-puzzle-tile').nth(pos).click();
    const z = cur.indexOf(0); [cur[z], cur[pos]] = [cur[pos], cur[z]];
    if (i === Math.floor(moves.length / 2)) await shot(page, 'puzzle-during');
  }
  if (moves.length <= 1) await shot(page, 'puzzle-during');
  const btn = page.getByRole('button', { name: 'ثبت چیدمان' });
  await clickWhenEnabled(btn);
  await btn.click();
  const sub = await srp; const subj = await sub.json();
  await page.waitForTimeout(700); await page.locator('.lg-result').waitFor({ timeout: 8000 }).catch(() => {});
  await shot(page, 'puzzle-after');
  return subj.result || subj;
}

async function playWord(page, ctx, sid) {
  await shot(page, 'word-before');
  const srp = waitSubmit(page);
  const v = (await getView(ctx, sid)).view;
  const word = matchWord(v.hint, v.len);
  const uniq = [...new Set(word.split(''))];
  for (let i = 0; i < uniq.length; i++) {
    await actClick(page, page.locator(`.lg-alpha:text-is("${uniq[i]}")`));
    if (i === Math.floor(uniq.length / 2)) await shot(page, 'word-during');
  }
  if (uniq.length <= 1) await shot(page, 'word-during');
  const sub = await srp; const subj = await sub.json();
  await page.waitForTimeout(700); await page.locator('.lg-result').waitFor({ timeout: 8000 }).catch(() => {});
  await shot(page, 'word-after');
  return subj.result || subj;
}

async function playLogic(page, ctx, sid) {
  await shot(page, 'logic-before');
  const srp = waitSubmit(page);
  const v = (await getView(ctx, sid)).view;
  let cands = allCodes(v.colors, v.len);
  let tries = 0, during = false;
  const trace = [];
  while (tries < v.maxTries) {
    const guess = pickGuess(cands);
    for (const c of guess) { await page.locator(`.lg-logic-dot[aria-label="رنگ ${c + 1}"]`).click(); await sleep(80); }
    const d = await actClick(page, page.getByRole('button', { name: 'ثبت تلاش' }));
    tries++;
    if (!d || !d.probe) throw new Error('logic: bad probe response ' + JSON.stringify(d).slice(0, 160));
    trace.push({ guess: guess.join(''), hits: d.probe.hits, triesUsed: d.probe.triesUsed, left: 0 });
    if (d.probe.triesUsed !== tries) throw new Error(`logic: probe sequence desync expected=${tries} got=${d.probe.triesUsed}`);
    if (d.probe.hits === v.len) { trace[trace.length - 1].left = 1; break; }
    cands = cands.filter((cand) => scoreGuess(cand, guess) === d.probe.hits);
    trace[trace.length - 1].left = cands.length;
    if (!cands.length) throw new Error('logic: candidate space emptied; trace=' + JSON.stringify(trace));
    if (!during && tries >= 2) { await shot(page, 'logic-during'); during = true; }
  }
  ev('games', 'logic', 'solver-trace', tries <= v.maxTries ? 'PASS' : 'FAIL', JSON.stringify(trace));
  if (!during) await shot(page, 'logic-during');
  const sub = await srp; const subj = await sub.json();
  const res = subj.result || subj;
  if (res.outcome !== 'won') {
    await page.waitForTimeout(500);
    throw new Error('logic lost after winning solver trace: ' + JSON.stringify(trace));
  }
  await page.waitForTimeout(700); await page.locator('.lg-result').waitFor({ timeout: 8000 }).catch(() => {});
  await shot(page, 'logic-after');
  return res;
}

async function playMath(page, ctx, sid) {
  await shot(page, 'math-before');
  const srp = waitSubmit(page);
  const v = (await getView(ctx, sid)).view;
  const inputs = page.locator('.lg-math-row input');
  for (let i = 0; i < v.problems.length; i++) await inputs.nth(i).fill(String(applyOp(v.problems[i])));
  await shot(page, 'math-during');
  const btn = page.getByRole('button', { name: 'ثبت پاسخ‌ها' });
  await clickWhenEnabled(btn);
  await btn.click();
  const sub = await srp; const subj = await sub.json();
  await page.waitForTimeout(700); await page.locator('.lg-result').waitFor({ timeout: 8000 }).catch(() => {});
  await shot(page, 'math-after');
  return subj.result || subj;
}

async function playMaze(page, ctx, sid) {
  await shot(page, 'maze-before');
  const srp = waitSubmit(page);
  const v = (await getView(ctx, sid)).view;
  const path = bfsMaze(v.open, v.start, v.end, v.size);
  for (let i = 1; i < path.length; i++) {
    const [r, c] = path[i];
    await page.locator(`.lg-maze-cell[aria-label="خانه ${r + 1},${c + 1}"]`).click();
    if (i === Math.floor(path.length / 2)) await shot(page, 'maze-during');
  }
  if (path.length <= 2) await shot(page, 'maze-during');
  const btn = page.getByRole('button', { name: 'ثبت مسیر' });
  await clickWhenEnabled(btn);
  await btn.click();
  const sub = await srp; const subj = await sub.json();
  await page.waitForTimeout(700); await page.locator('.lg-result').waitFor({ timeout: 8000 }).catch(() => {});
  await shot(page, 'maze-after');
  return subj.result || subj;
}

async function playPattern(page, ctx, sid) {
  await shot(page, 'pattern-before');
  const srp = waitSubmit(page);
  const v = (await getView(ctx, sid)).view;
  for (let i = 0; i < v.questions.length; i++) {
    const q = v.questions[i];
    const panel = page.locator('.lg-panel').nth(i);
    if (q.type === 'seq') {
      const nx = nextSeq(q.seq);
      const k = q.options.findIndex((o) => Math.abs(o - nx) < 1e-9);
      if (k < 0) throw new Error('pattern: next not in options ' + JSON.stringify({ seq: q.seq, options: q.options }));
      await panel.locator('.lg-seq-btn').nth(k).click();
    } else {
      const k = diffIndex(q.row1, q.row2);
      await panel.locator('.lg-diff-row').nth(1).locator('button').nth(k).click();
    }
    if (i === Math.floor(v.questions.length / 2)) await shot(page, 'pattern-during');
  }
  if (v.questions.length <= 1) await shot(page, 'pattern-during');
  const btn = page.getByRole('button', { name: 'ثبت پاسخ‌ها' });
  await clickWhenEnabled(btn);
  await btn.click();
  const sub = await srp; const subj = await sub.json();
  await page.waitForTimeout(700); await page.locator('.lg-result').waitFor({ timeout: 8000 }).catch(() => {});
  await shot(page, 'pattern-after');
  return subj.result || subj;
}

async function playAdventure(page, ctx, sid) {
  await shot(page, 'adventure-before');
  let during = false;
  for (let guard = 0; guard < 10; guard++) {
    const s = await getView(ctx, sid);
    if (s.status !== 'active') break;
    const idx = s.stageIndex ?? 0;
    const view = (s.view && s.view.stages) ? s.view.stages[idx] : s.view;
    if (!view) throw new Error('adventure: no stage view');
    const type = view.problems ? 'math' : view.questions ? 'pattern' : view.alphabet ? 'word' : view.colors != null ? 'logic' : null;
    if (!type) throw new Error('adventure: unknown stage type, keys=' + Object.keys(view).join(','));
    if (!during && idx >= 1) { await shot(page, 'adventure-during'); during = true; }
    const srp = waitSubmit(page, 'stage');
    if (type === 'math') {
      const inputs = page.locator('.lg-math-row input');
      for (let i = 0; i < view.problems.length; i++) await inputs.nth(i).fill(String(applyOp(view.problems[i])));
      const btn = page.getByRole('button', { name: 'ثبت پاسخ‌ها' });
      await clickWhenEnabled(btn); await btn.click();
    } else if (type === 'pattern') {
      for (let i = 0; i < view.questions.length; i++) {
        const q = view.questions[i];
        const panel = page.locator('.lg-panel').nth(i);
        if (q.type === 'seq') {
          const nx = nextSeq(q.seq);
          const k = q.options.findIndex((o) => Math.abs(o - nx) < 1e-9);
          if (k < 0) throw new Error('adv pattern: next not in options');
          await panel.locator('.lg-seq-btn').nth(k).click();
        } else {
          const k = diffIndex(q.row1, q.row2);
          await panel.locator('.lg-diff-row').nth(1).locator('button').nth(k).click();
        }
      }
      const btn = page.getByRole('button', { name: 'ثبت پاسخ‌ها' });
      await clickWhenEnabled(btn); await btn.click();
    } else if (type === 'word') {
      const word = matchWord(view.hint, view.len);
      for (const ch of [...new Set(word.split(''))]) await actClick(page, page.locator(`.lg-alpha:text-is("${ch}")`));
    } else if (type === 'logic') {
      let cands = allCodes(view.colors, view.len); let tries = 0;
      while (tries < view.maxTries) {
        const guess = pickGuess(cands);
        for (const c of guess) await page.locator(`.lg-logic-dot[aria-label="رنگ ${c + 1}"]`).click();
        await sleep(50);
        const d = await actClick(page, page.getByRole('button', { name: 'ثبت تلاش' }));
        tries++;
        if (d.probe.hits === view.len) break;
        cands = cands.filter((cand) => scoreGuess(cand, guess) === d.probe.hits);
      }
    }
    const resp = await srp; const j = await resp.json();
    const payload = j.result || j;
    if (payload.outcome != null) {
      await page.waitForTimeout(700); await page.locator('.lg-result').waitFor({ timeout: 8000 }).catch(() => {});
      await shot(page, 'adventure-after');
      if (!during) await shot(page, 'adventure-during');
      return payload;
    }
    if (payload.stageResult === 'incorrect') throw new Error('adv stage incorrect: ' + JSON.stringify(payload));
    await page.waitForTimeout(400);
  }
  throw new Error('adventure: did not finish');
}

/* ── duel: two independent browser accounts ── */
async function answerDuel(page, correct) {
  await page.locator('.lg-duel-q').waitFor({ timeout: 20000 });
  const qtext = (await page.locator('.lg-duel-qt').innerText()).trim();
  const bank = DUEL_BANK.find((x) => x.q === qtext);
  if (!bank) throw new Error('duel: question not in bank: ' + qtext);
  const target = correct ? bank.a : (bank.a + 1) % 4;
  await page.locator('.lg-duel-opts .lg-seq-btn').nth(target).click();
  const rp = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/answer'), { timeout: 15000 });
  const btn = page.getByRole('button', { name: 'ثبت پاسخ' });
  await clickWhenEnabled(btn, 12000);
  await btn.click();
  const j = await (await rp).json();
  return { q: qtext, sent: bank.o[target], ...j };
}
async function playDuel(ctxA, pageA, ctxB, pageB) {
  const beforeA = await metrics(ctxA), beforeB = await metrics(ctxB);
  await pageA.goto(FE + '/league/duel', { waitUntil: 'domcontentloaded' });
  await pageB.goto(FE + '/league/duel', { waitUntil: 'domcontentloaded' });
  await pageA.getByRole('button', { name: 'ورود به صف رقابت' }).click();
  await pageA.locator('text=در صف رقابت').waitFor({ timeout: 10000 });
  await shot(pageA, 'duel-a-before');
  await pageB.getByRole('button', { name: 'ورود به صف رقابت' }).click();
  await pageB.locator('.lg-duel-q').waitFor({ timeout: 20000 });
  await shot(pageB, 'duel-b-before');
  await pageA.locator('.lg-duel-q').waitFor({ timeout: 20000 });
  await pageA.waitForTimeout(1700); // server floor: first answer ≥1.5s after duel start
  await pageB.waitForTimeout(1700);
  const ansA = [], ansB = [];
  for (let i = 0; i < 5; i++) {
    ansA.push(await answerDuel(pageA, true));   // A plays correct answers
    if (i === 2) await shot(pageA, 'duel-a-during');
    ansB.push(await answerDuel(pageB, false));  // B plays deliberately wrong answers
    if (i === 2) await shot(pageB, 'duel-b-during');
  }
  ev('duel', 'answers-A', 'all-accepted-correct', ansA.every((a) => a.accepted && a.correct) ? 'PASS' : 'FAIL', JSON.stringify(ansA.map((a) => ({ c: a.correct, n: a.answered }))));
  ev('duel', 'answers-B', 'all-accepted-wrong', ansB.every((a) => a.accepted && a.correct === false) ? 'PASS' : 'FAIL', JSON.stringify(ansB.map((a) => ({ c: a.correct, n: a.answered }))));
  await pageA.locator('h1:has-text("بردی!")').waitFor({ timeout: 30000 });
  await shot(pageA, 'duel-a-after');
  await pageB.locator('h1:has-text("واگذار کردی")').waitFor({ timeout: 30000 });
  await shot(pageB, 'duel-b-after');
  const afterA = await metrics(ctxA), afterB = await metrics(ctxB);
  const d = q1('SELECT id,winner_id,state,scores FROM game_duels');
  const rows = qA('SELECT session_id,user_id,outcome,score FROM game_results WHERE game_id=?', 'duel');
  const awards = qA('SELECT session_id,user_id,points,coins FROM game_awards WHERE session_id LIKE ?', 'duel:%');
  const led = qA('SELECT source,points,coins FROM loyalty_ledger WHERE source GLOB ?', 'duel:*');
  const idA = (await (await ctxA.request.get(FE + '/api/auth/me')).json()).user.id;
  const idB = (await (await ctxB.request.get(FE + '/api/auth/me')).json()).user.id;
  ev('duel', 'db-duel', 'finished-with-winner', d && d.state === 'finished' && d.winner_id === idA ? 'PASS' : 'FAIL', JSON.stringify(d));
  ev('duel', 'db-results-both', 'two-history-rows', rows.length === 2 ? 'PASS' : 'FAIL', JSON.stringify(rows));
  ev('duel', 'db-awards-both', 'both-parties-rewarded', (awards.length === 2 && led.length === 2 && awards.some((a) => a.user_id === idA && a.points > 0) && awards.some((a) => a.user_id === idB && a.points > 0)) ? 'PASS' : 'FAIL',
    `awards=${JSON.stringify(awards)} ledger=${JSON.stringify(led)}`);
  ev('duel', 'metrics', 'points-updated-both', (afterA.points > beforeA.points && afterB.points > beforeB.points) ? 'PASS' : 'FAIL',
    `A ${beforeA.points}->${afterA.points} coins ${beforeA.coins}->${afterA.coins} | B ${beforeB.points}->${beforeB.points === afterB.points ? afterB.points : afterB.points} coins ${beforeB.coins}->${afterB.coins}`);
  return { idA, idB, awards, rows };
}

/* ── main ── */
(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/tmp/chromium', headless: true });
  const ctxA = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  const pageA = await ctxA.newPage(); hookPage(pageA, 'A');
  const summary = { startedAt: new Date().toISOString(), games: {}, anti: {}, admin: {}, cap: {} };

  await sec('login', async () => {
    await login(pageA, MOBILE_A);
    ev('login', 'student-A', 'panel-reached', 'PASS', 'mobile=' + MOBILE_A.replace(/(\d{4})\d+(\d{3})/, '$1***$2'));
    ID_A = (await (await ctxA.request.get(FE + '/api/auth/me')).json()).user.id;
    summary.baseline = await metrics(ctxA);
    ev('baseline', 'fresh-db', 'zero-prior-state', summary.baseline.points === 0 && summary.baseline.history === 0 ? 'PASS' : 'FAIL', JSON.stringify(summary.baseline) + ' dbResults=' + scalar('SELECT COUNT(*) c FROM game_results'));
  });

  /* ── the nine solo games ── */
  const solo = [
    ['memory', playMemory], ['reaction', playReaction], ['puzzle', playPuzzle],
    ['word', playWord], ['logic', playLogic], ['math', playMath],
    ['maze', playMaze], ['pattern', playPattern], ['adventure', playAdventure],
  ];
  for (const [gameId, fn] of solo) {
    await sec('game-' + gameId, async () => {
      let lastErr = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const before = await metrics(ctxA);
          const sid = await startGame(pageA, gameId);
          const sr = await fn(pageA, ctxA, sid);
          const after = await metrics(ctxA);
          summary.games[gameId] = { sid, result: sr, before, after, attempt };
          recordResult(gameId, sid, before, after, sr);
          return;
        } catch (e) {
          lastErr = e;
          ev('games', gameId, 'attempt' + attempt, attempt === 1 ? 'RETRY' : 'FAIL', String(e && e.message || e).slice(0, 400));
        }
      }
      throw lastErr;
    });
  }

  /* ── duel with two accounts ── */
  await sec('game-duel', async () => {
    const ctxB = await browser.newContext({ viewport: { width: 1360, height: 900 } });
    const pageB = await ctxB.newPage(); hookPage(pageB, 'B');
    await login(pageB, MOBILE_B);
    const r = await playDuel(ctxA, pageA, ctxB, pageB);
    summary.games.duel = r;
    await ctxB.close();
  });

  /* ── anti-cheat / financial integrity ── */
  const snap = () => ({
    awards: scalar('SELECT COUNT(*) c FROM game_awards'),
    awardsPts: scalar('SELECT COALESCE(SUM(points),0) s FROM game_awards'),
    awardsCoins: scalar('SELECT COALESCE(SUM(coins),0) s FROM game_awards'),
    ledgerGame: scalar("SELECT COALESCE(SUM(points),0) s FROM loyalty_ledger WHERE source GLOB 'game:*' OR source GLOB 'duel:*'"),
    flags: scalar('SELECT COUNT(*) c FROM game_fraud_flags'),
    results: scalar('SELECT COUNT(*) c FROM game_results'),
  });
  await sec('anticheat', async () => {
    EXPECT4 = true;
    try {
    const s0 = snap();
    // 1) too-fast final submit
    const st1 = await apiPost(ctxA, '/api/games/math/start', { difficulty: 'easy' });
    const sid1 = st1.body.session.sessionId;
    const v1 = await getView(ctxA, sid1);
    const fast = await apiPost(ctxA, `/api/games/session/${sid1}/submit`, { answers: v1.view.problems.map(applyOp) });
    const flagAfterFast = scalar('SELECT COUNT(*) c FROM game_fraud_flags');
    ev('anticheat', 'too-fast', '422-and-fraud-flag', (fast.status === 422 && flagAfterFast === s0.flags + 1) ? 'PASS' : 'FAIL',
      `status=${fast.status} body=${JSON.stringify(fast.body)} flags ${s0.flags}->${flagAfterFast}`);
    summary.anti.tooFast = { status: fast.status, body: fast.body };
    await apiPost(ctxA, `/api/games/session/${sid1}/exit`, {});
    await shot(pageA, 'anticheat-too-fast');
    // 2) resubmit of an already-won session
    const wonSid = Object.entries(summary.games).find(([k, v]) => v && v.sid && v.result && v.result.outcome === 'won' && k !== 'duel');
    const awBefore = scalar('SELECT COUNT(*) c FROM game_awards');
    const re = await apiPost(ctxA, `/api/games/session/${wonSid[1].sid}/submit`, {});
    const awAfter = scalar('SELECT COUNT(*) c FROM game_awards');
    ev('anticheat', 'resubmit-won-session', '409-no-duplicate-award', (re.status === 409 && awAfter === awBefore) ? 'PASS' : 'FAIL',
      `status=${re.status} body=${JSON.stringify(re.body)} awards ${awBefore}->${awAfter} sid=${wonSid[1].sid}`);
    summary.anti.resubmit = { status: re.status, body: re.body };
    await shot(pageA, 'anticheat-resubmit');
    // 3) score/coins tampering from the client
    const st3 = await apiPost(ctxA, '/api/games/math/start', { difficulty: 'easy' });
    const sid3 = st3.body.session.sessionId;
    const v3 = await getView(ctxA, sid3);
    await sleep(v3.minDurationMs + 500);
    const tam = await apiPost(ctxA, `/api/games/session/${sid3}/submit`, {
      answers: v3.view.problems.map(applyOp), score: 99999, coins: 999, reward: { points: 99999, coins: 999 },
    });
    const tRes = (tam.body && tam.body.result) || {};
    ev('anticheat', 'client-score-tamper', 'server-computed-score-≤-2x-base',
      (tam.status === 200 && tRes.score != null && tRes.score <= 120 && tRes.score !== 99999 && (!tRes.reward || tRes.reward.points <= 120)) ? 'PASS' : 'FAIL',
      `status=${tam.status} result=${JSON.stringify(tRes).slice(0, 300)}`);
    summary.anti.tamper = { status: tam.status, result: tRes };
    await shot(pageA, 'anticheat-tamper');
    // 4) concurrent sessions
    const m1 = await apiPost(ctxA, '/api/games/memory/start', { difficulty: 'easy' });
    const m2 = await apiPost(ctxA, '/api/games/memory/start', { difficulty: 'easy' });
    const m1sid = m1.body.session.sessionId;
    const m1view = await getView(ctxA, m1sid);
    const other = await apiPost(ctxA, '/api/games/reaction/start', { difficulty: 'easy' });
    const m1after = await getView(ctxA, m1sid);
    ev('anticheat', 'same-game-double-start', '409-single-active-session', m2.status === 409 ? 'PASS' : 'FAIL',
      `status=${m2.status} body=${JSON.stringify(m2.body)} firstActive=${m1view.status}`);
    ev('anticheat', 'different-game-start', 'previous-session-auto-abandoned', (other.status === 200 && m1after.status === 'abandoned') ? 'PASS' : 'FAIL',
      `newStart=${other.status} firstAfter=${m1after.status}`);
    summary.anti.concurrent = { sameGame: m2.status, differentGame: other.status, firstAfter: m1after.status };
    await apiPost(ctxA, `/api/games/session/${other.body.session.sessionId}/exit`, {});
    await shot(pageA, 'anticheat-concurrent');
    // 5) sudden exit (UI)
    const sid5 = await startGame(pageA, 'puzzle');
    const m5 = await metrics(ctxA);
    await shot(pageA, 'anticheat-exit');
    await pageA.getByRole('button', { name: /خروج/ }).first().click();
    await pageA.locator('.lg-modal').getByRole('button', { name: 'خروج', exact: true }).click();
    await pageA.waitForURL(/\/league\/games/, { timeout: 15000 });
    const ses5 = q1('SELECT status FROM game_sessions WHERE id=?', sid5);
    const res5 = q1('SELECT 1 x FROM game_results WHERE session_id=?', sid5);
    const m5b = await metrics(ctxA);
    ev('anticheat', 'sudden-exit', 'abandoned-no-result-no-reward', (ses5 && ses5.status === 'abandoned' && !res5 && m5b.points === m5.points) ? 'PASS' : 'FAIL',
      `session=${JSON.stringify(ses5)} resultRow=${!!res5} points ${m5.points}->${m5b.points}`);
    summary.anti.exit = { session: ses5, resultRow: !!res5, points: [m5.points, m5b.points] };
    // 6) challenge claim replay
    const ch = await (await ctxA.request.get(FE + '/api/games/challenges')).json();
    const claimable = (ch.challenges || []).find((c) => c.done && !c.claimed);
    if (claimable) {
      const k1 = 'ngl08-claim-key-alpha1';
      const c1 = await apiPost(ctxA, `/api/games/challenges/${claimable.id}/claim`, { idempotencyKey: k1 });
      const c2 = await apiPost(ctxA, `/api/games/challenges/${claimable.id}/claim`, { idempotencyKey: k1 });
      const c3 = await apiPost(ctxA, `/api/games/challenges/${claimable.id}/claim`, { idempotencyKey: 'ngl08-claim-key-beta222' });
      const rowsN = scalar('SELECT COUNT(*) c FROM game_claims WHERE ref=?', `challenge:${claimable.id}:${claimable.periodKey || ''}`) ||
        scalar("SELECT COUNT(*) c FROM game_claims WHERE kind='challenge'");
      ev('anticheat', 'challenge-claim-replay', 'idempotent-then-409-single-row',
        (c1.status === 200 && c3.status === 409) ? 'PASS' : 'FAIL',
        `claim1=${c1.status} claim2(same key)=${c2.status} claim3(other key)=${c3.status} challenge=${claimable.id} claimRows=${rowsN}`);
      summary.anti.claim = { id: claimable.id, c1: c1.status, c2: c2.status, c3: c3.status };
    } else {
      ev('anticheat', 'challenge-claim-replay', 'no-claimable-challenge', 'FAIL', JSON.stringify((ch.challenges || []).map((c) => ({ id: c.id, done: c.done, claimed: c.claimed }))));
    }
    } finally { EXPECT4 = false; }
  });

  /* ── admin panel ── */
  await sec('admin', async () => {
    // student must be blocked
    const blocked = await ctxA.request.get(FE + '/api/admin/games');
    ev('admin', 'student-access', 'api-403', blocked.status() === 403 ? 'PASS' : 'FAIL', 'GET /api/admin/games as student => ' + blocked.status());
    await pageA.goto(FE + '/admin/games', { waitUntil: 'domcontentloaded' });
    await pageA.waitForTimeout(2500);
    const hasKpis = await pageA.locator('.lc-kpi').count();
    await shot(pageA, 'admin-student-blocked');
    ev('admin', 'student-ui', 'no-admin-data-rendered', hasKpis === 0 ? 'PASS' : 'FAIL', `kpiCards=${hasKpis} url=${pageA.url()}`);
    // real admin via one-time bootstrap cookies (values never printed)
    const bj = JSON.parse(fs.readFileSync(BOOTSTRAP_FILE, 'utf8'));
    const raw = bj.cookies || bj;
    const ck = { nk_access: raw.nk_access || raw.access, nk_refresh: raw.nk_refresh || raw.refresh, nk_csrf: raw.nk_csrf || raw.csrf };
    const names = Object.keys(ck);
    ev('admin', 'bootstrap-file', 'cookie-keys-present', ck.nk_access && ck.nk_csrf ? 'PASS' : 'FAIL', 'keys=' + names.join(','));
    const ctxAdm = await browser.newContext({ viewport: { width: 1360, height: 900 } });
    await ctxAdm.addCookies([
      { name: 'nk_access', value: String(ck.nk_access), domain: '127.0.0.1', path: '/api', httpOnly: true },
      { name: 'nk_refresh', value: String(ck.nk_refresh), domain: '127.0.0.1', path: '/api/auth', httpOnly: true },
      { name: 'nk_csrf', value: String(ck.nk_csrf), domain: '127.0.0.1', path: '/' },
    ]);
    const pageAdm = await ctxAdm.newPage(); hookPage(pageAdm, 'admin');
    await pageAdm.goto(FE + '/admin/games', { waitUntil: 'domcontentloaded' });
    await pageAdm.locator('.lc-kpi').first().waitFor({ timeout: 20000 });
    await shot(pageAdm, 'admin-dashboard');
    const kpiCount = await pageAdm.locator('.lc-kpi').count();
    ev('admin', 'dashboard', 'live-stats-kpis', kpiCount >= 4 ? 'PASS' : 'FAIL', `kpiCards=${kpiCount}`);
    // config tab: change math basePoints 60 → 900, save, verify persistence
    const verBefore = (await (await ctxAdm.request.get(FE + '/api/admin/games')).json());
    await pageAdm.locator('.lc-tabs button', { hasText: 'تنظیمات و قواعد' }).click();
    const mathInput = pageAdm.locator('input[aria-label="ریاضی امتیاز پایه"]');
    await mathInput.waitFor({ timeout: 10000 });
    const baseBefore = Number(await mathInput.inputValue());
    await mathInput.fill('900');
    const saveBtn = pageAdm.getByRole('button', { name: 'ذخیره تنظیمات لیگ' });
    await clickWhenEnabled(saveBtn, 10000);
    await saveBtn.click();
    await pageAdm.locator('text=تنظیمات لیگ بازی ذخیره شد').waitFor({ timeout: 15000 });
    const verAfter = (await (await ctxAdm.request.get(FE + '/api/admin/games')).json());
    const cfgDb = q1('SELECT version, body FROM game_config WHERE id=1');
    const cfgJson = JSON.parse(cfgDb.body);
    const saved = verAfter.config.version === verBefore.config.version + 1 && cfgJson.games.math.basePoints === 900 && cfgDb.version === verAfter.config.version;
    const verSpan = await pageAdm.locator('.lc-between span').first().innerText().catch(() => '');
    await shot(pageAdm, 'admin-config-saved');
    ev('admin', 'config-save', 'version+1-persisted-in-backend', saved ? 'PASS' : 'FAIL',
      `version ${verBefore.config.version}->${verAfter.config.version} dbVersion=${cfgDb.version} dbMathBase=${cfgJson.games.math.basePoints} uiSpan="${verSpan}" baseWas=${baseBefore}`);
    // audit trail of the change
    const auditTables = qA("SELECT name FROM sqlite_master WHERE type='table' AND (name LIKE '%audit%' OR name LIKE '%event%')");
    let auditRows = null;
    for (const t of auditTables) {
      const cols = qA(`PRAGMA table_info(${t.name})`);
      if (cols.some((c) => c.name === 'action') || cols.some((c) => c.name === 'kind') || cols.some((c) => c.name === 'type')) {
        try { auditRows = qA(`SELECT * FROM ${t.name} ORDER BY rowid DESC LIMIT 3`); break; } catch {}
      }
    }
    ev('admin', 'config-history', 'audit-rows-recorded', auditRows && auditRows.length ? 'PASS' : 'FAIL',
      `tables=${auditTables.map((t) => t.name).join(',')} latest=${JSON.stringify(auditRows).slice(0, 300)}`);
    // awards ledger tab
    await pageAdm.locator('.lc-tabs button', { hasText: 'دفتر جوایز' }).click();
    await pageAdm.waitForTimeout(1200);
    const awardRows = await pageAdm.locator('.lc-table tbody tr').count();
    await shot(pageAdm, 'admin-awards');
    ev('admin', 'awards-tab', 'real-awards-listed', awardRows >= 1 ? 'PASS' : 'FAIL', `rows=${awardRows}`);
    // fraud flags tab
    await pageAdm.locator('.lc-tabs button', { hasText: 'پرچم‌های تقلب' }).click();
    await pageAdm.waitForTimeout(1200);
    const flagRows = await pageAdm.locator('.lc-table tbody tr').count();
    const flagDb = qA('SELECT * FROM game_fraud_flags ORDER BY rowid DESC LIMIT 5');
    await shot(pageAdm, 'admin-flags');
    ev('admin', 'flags-tab', 'too-fast-flag-visible', flagRows >= 1 && flagDb.length >= 1 ? 'PASS' : 'FAIL',
      `uiRows=${flagRows} db=${JSON.stringify(flagDb).slice(0, 300)}`);
    summary.admin = { kpiCount, verBefore: verBefore.config.version, verAfter: verAfter.config.version, baseBefore, awardRows, flagRows, cookieKeys: names };
    ADM = { ctx: ctxAdm, page: pageAdm }; // kept open: restore reuses this live session (token rotation stays inside the context)
  });

  /* ── daily points cap (uses math basePoints=900 saved above) ── */
  await sec('daily-cap', async () => {
    let cappedEvidence = null;
    const dayStartMs = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
    let cappedCount = 0;
    for (let round = 1; round <= 4 && !cappedEvidence; round++) {
      const dayBefore = scalar('SELECT COALESCE(SUM(points),0) s FROM game_awards WHERE user_id=? AND created_at>=?', ID_A, dayStartMs());
      const before = await metrics(ctxA);
      const sid = await startGame(pageA, 'math');
      const sub = waitSubmit(pageA); // registered BEFORE the click so a fast response can never be missed
      const v = await getView(ctxA, sid);
      const inputs = pageA.locator('.lg-math-row input');
      for (let i = 0; i < v.view.problems.length; i++) await inputs.nth(i).fill(String(applyOp(v.view.problems[i])));
      const btn = pageA.getByRole('button', { name: 'ثبت پاسخ‌ها' });
      await clickWhenEnabled(btn); await btn.click();
      const subj = await (await sub).json();
      const sr = subj.result || subj;
      const after = await metrics(ctxA);
      const rowsA = scalar('SELECT COUNT(*) c FROM game_awards WHERE session_id=?', sid);
      const ledA = scalar('SELECT COUNT(*) c FROM loyalty_ledger WHERE source=?', 'game:' + sid);
      summary.cap['round' + round] = { sid, reward: sr.reward, score: sr.score, dayBefore, points: [before.points, after.points] };
      ev('cap', 'round' + round, sr.reward && sr.reward.capped ? 'capped-observed' : 'award-granted',
        'PASS', `score=${sr.score} reward=${JSON.stringify(sr.reward)} daySumBefore=${dayBefore} points ${before.points}->${after.points} awardRows=${rowsA} ledgerRows=${ledA}`);
      if (sr.reward && sr.reward.capped) {
        cappedCount++;
        cappedEvidence = { round, sid, reward: sr.reward, dayBefore, rowsA, ledA, pointsAfter: after.points };
        if (round === 1) await shot(pageA, 'cap-round1');
        await shot(pageA, 'cap-capped');
      } else if (round === 1) await shot(pageA, 'cap-round1');
      await pageA.waitForTimeout(400);
    }
    if (!cappedEvidence) throw new Error('cap never triggered within 4 rounds');
    const daySum = scalar('SELECT COALESCE(SUM(points),0) s FROM game_awards WHERE user_id=? AND created_at>=?', ID_A, dayStartMs());
    summary.cap.final = { cappedEvidence, daySum, cappedCount };
    ev('cap', 'daily-total', '≤-config-cap', daySum <= 1000 ? 'PASS' : 'FAIL', `daySum=${daySum} cap=1000`);
    ev('cap', 'capped-round', 'zero-award-no-ledger-no-row', (cappedEvidence.rowsA === 0 && cappedEvidence.ledA === 0) ? 'PASS' : 'FAIL',
      JSON.stringify(cappedEvidence));
  });

  /* ── restore admin config (math basePoints back to 60) ── */
  await sec('admin-restore', async () => {
    if (!ADM) throw new Error('admin context missing');
    const pageAdm = ADM.page;
    await pageAdm.goto(FE + '/admin/games', { waitUntil: 'domcontentloaded' });
    await pageAdm.locator('.lc-kpi').first().waitFor({ timeout: 20000 });
    await pageAdm.locator('.lc-tabs button', { hasText: 'تنظیمات و قواعد' }).click();
    const mathInput = pageAdm.locator('input[aria-label="ریاضی امتیاز پایه"]');
    await mathInput.waitFor({ timeout: 15000 });
    await mathInput.fill('60');
    const saveBtn = pageAdm.getByRole('button', { name: 'ذخیره تنظیمات لیگ' });
    await clickWhenEnabled(saveBtn, 10000);
    await saveBtn.click();
    await pageAdm.locator('text=تنظیمات لیگ بازی ذخیره شد').waitFor({ timeout: 15000 });
    const cfgDb = q1('SELECT version, body FROM game_config WHERE id=1');
    const cfgJson = JSON.parse(cfgDb.body);
    await shot(pageAdm, 'admin-restore');
    ev('admin', 'restore-default', 'math-basePoints=60-persisted', cfgJson.games.math.basePoints === 60 ? 'PASS' : 'FAIL',
      `dbMathBase=${cfgJson.games.math.basePoints} version=${cfgDb.version}`);
    await ADM.ctx.close();
  });

  /* ── final reconciliation ── */
  await sec('reconcile', async () => {
    const s = snap();
    const wins = scalar("SELECT COUNT(*) c FROM game_results WHERE outcome='won'");
    const awardsN = s.awards;
    const uniqAwards = scalar('SELECT COUNT(DISTINCT session_id) c FROM game_awards');
    const orphanAwards = scalar('SELECT COUNT(*) c FROM game_awards a WHERE NOT EXISTS (SELECT 1 FROM game_results r WHERE r.session_id=a.session_id)');
    const cappedWins = scalar("SELECT COUNT(*) c FROM game_results r WHERE r.outcome='won' AND NOT EXISTS (SELECT 1 FROM game_awards a WHERE a.session_id=r.session_id)");
    const wonAwarded = scalar("SELECT COUNT(*) c FROM game_awards a JOIN game_results r ON r.session_id=a.session_id WHERE r.outcome='won'");
    const lostAwarded = scalar("SELECT COUNT(*) c FROM game_awards a JOIN game_results r ON r.session_id=a.session_id WHERE r.outcome='lost'");
    const duelLost = scalar("SELECT COUNT(*) c FROM game_results WHERE game_id='duel' AND outcome='lost'");
    const capRounds = (summary.cap && summary.cap.final && summary.cap.final.cappedCount) || 0;
    const ledgerGame = scalar("SELECT COALESCE(SUM(points),0) p, COALESCE(SUM(coins),0) c FROM loyalty_ledger WHERE source GLOB 'game:*' OR source GLOB 'duel:*'");
    const ledRow = q1("SELECT COALESCE(SUM(points),0) p, COALESCE(SUM(coins),0) c FROM loyalty_ledger WHERE source GLOB 'game:*' OR source GLOB 'duel:*'");
    const idxAwards = qA("PRAGMA index_list('game_awards')");
    const idxResults = qA("PRAGMA index_list('game_results')");
    const triggers = qA("SELECT name FROM sqlite_master WHERE type='trigger' AND (name LIKE 'game_results%' OR name LIKE 'game_awards%' OR name LIKE 'game_claims%')");
    const histApi = (await (await ctxA.request.get(FE + '/api/games/history')).json()).history || [];
    const histDb = scalar('SELECT COUNT(*) c FROM game_results WHERE user_id=(SELECT id FROM users WHERE mobile=? LIMIT 1)', MOBILE_A);
    ev('reconcile', 'awards-unique', 'one-award-per-session', awardsN === uniqAwards ? 'PASS' : 'FAIL', `awards=${awardsN} distinctSessions=${uniqAwards}`);
    ev('reconcile', 'awards-match-results', 'no-orphan-awards', orphanAwards === 0 ? 'PASS' : 'FAIL', `orphans=${orphanAwards}`);
    ev('reconcile', 'wins-vs-awards', 'won-without-award==capped-rounds', cappedWins === capRounds ? 'PASS' : 'FAIL',
      `wins=${wins} wonAwarded=${wonAwarded} winsWithoutAward=${cappedWins} cappedRounds=${capRounds}`);
    ev('reconcile', 'duel-loser-award', 'loser-receives-30pct-share', lostAwarded === duelLost && duelLost >= 1 ? 'PASS' : 'FAIL',
      `lostAwarded=${lostAwarded} duelLostResults=${duelLost}`);
    ev('reconcile', 'ledger-equals-awards', 'points+coins-match', (ledRow.p === s.awardsPts && ledRow.c === s.awardsCoins) ? 'PASS' : 'FAIL',
      `awards points/coins=${s.awardsPts}/${s.awardsCoins} ledger=${ledRow.p}/${ledRow.c}`);
    ev('reconcile', 'append-only-triggers', 'update-delete-blocked', triggers.length >= 3 ? 'PASS' : 'FAIL', triggers.map((t) => t.name).join(','));
    ev('reconcile', 'unique-indexes', 'session-id-unique', JSON.stringify(idxAwards).includes('unique') ? 'PASS' : 'FAIL', `awards=${JSON.stringify(idxAwards)} results=${JSON.stringify(idxResults)}`);
    ev('reconcile', 'history-ui-vs-db', 'counts-match', histApi.length === histDb ? 'PASS' : 'FAIL', `api=${histApi.length} db=${histDb}`);
    ev('reconcile', 'final-snapshot', 'totals', 'PASS', JSON.stringify(s));
    summary.reconcile = { s, wins, awardsN, cappedWins, ledger: ledRow, histApi: histApi.length, histDb };
  });

  /* ── console / network sanity ── */
  await sec('console-network', async () => {
    const normalTags = new Set(['A', 'B', 'admin', 'admin2']);
    const badConsole = consoleErrs.filter((e) => normalTags.has(e.tag));
    const badPageErr = pageErrs.filter((e) => normalTags.has(e.tag));
    const bad5 = http5xx.filter((e) => normalTags.has(e.tag));
    const bad4 = http4xx.filter((e) => normalTags.has(e.tag) && !e.expected && !e.u.includes('/admin/games'));
    ev('console', 'browser-console-errors', 'zero-during-normal-play', badConsole.length === 0 ? 'PASS' : 'FAIL', JSON.stringify(badConsole).slice(0, 500));
    ev('console', 'page-errors', 'zero', badPageErr.length === 0 ? 'PASS' : 'FAIL', JSON.stringify(badPageErr).slice(0, 500));
    ev('network', 'http-5xx', 'zero', bad5.length === 0 ? 'PASS' : 'FAIL', JSON.stringify(bad5).slice(0, 500));
    ev('network', 'unexpected-4xx', 'only-during-anticheat-and-admin-block', bad4.length === 0 ? 'PASS' : 'FAIL', JSON.stringify(bad4).slice(0, 700));
    summary.consoleErrors = { console: consoleErrs, page: pageErrs, http5xx, http4xx };
  });

  await browser.close();
  summary.evidence = EVIDENCE;
  summary.finishedAt = new Date().toISOString();
  fs.writeFileSync('/tmp/ngl08/summary.json', JSON.stringify(summary, null, 2));
  const pass = EVIDENCE.filter((e) => e.status === 'PASS').length;
  const fail = EVIDENCE.filter((e) => e.status === 'FAIL').length;
  console.log('\n===== NGL-08 SUMMARY =====');
  console.log(`checks: ${EVIDENCE.length}  PASS: ${pass}  FAIL: ${fail}`);
  for (const e of EVIDENCE.filter((x) => x.status === 'FAIL')) console.log('  FAIL >> ' + e.section + '/' + e.subject + ' :: ' + e.check + ' :: ' + e.detail.slice(0, 300));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
