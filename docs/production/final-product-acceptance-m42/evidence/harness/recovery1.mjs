// M42 — Recovery part 1: backup, restore-to-empty, wrong key, counts, pre-kill snapshot
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
const SRC = '/tmp/m42-di-data';
const ENC = '/tmp/m42-backup.enc';
const REST = '/tmp/m42-restored';
const R = [];
const rec = (id, title, expected, actual, ok, extra = {}) => {
  const status = ok === 'BLOCKED' ? 'BLOCKED' : ok ? 'PASS' : 'FAIL';
  R.push({ id, title, expected, actual: String(actual).slice(0, 700), status, commit: 'af36cf9', at: new Date().toISOString(), ...extra });
  console.log(`${status}\t${id}\t${title}`); if (status === 'FAIL') console.log('   ACTUAL:', String(actual).slice(0, 400));
};
const KEY = crypto.randomBytes(32).toString('hex'); // backup key ≠ settings key
const env = { ...process.env, NIMKAT_BACKUP_KEY: KEY };
const runCli = (args, e = env) => {
  try { const out = execFileSync('node', ['scripts/backup.js', ...args], { cwd: '/home/user/nimkat/backend', env: e, encoding: 'utf8' }); return { code: 0, out: out.trim() }; }
  catch (e2) { return { code: 1, out: (e2.stdout || '') + (e2.stderr || ''), msg: String(e2.message).slice(0, 150) }; }
};
const counts = (dir) => JSON.parse(execFileSync('node', ['-e', `
const db=require('better-sqlite3')('${dir}/nimkat.db',{readonly:true});
const t=['users','classes','class_occurrences','bookings','booking_seats','payment_intents','ledger_journals','ledger_entries','editor_media','learning_materials','auth_sessions','parent_links','chat_rooms'];
console.log(JSON.stringify(Object.fromEntries(t.map(x=>{try{return[x,db.prepare('SELECT COUNT(*) n FROM '+x).get().n]}catch{return[x,'na']}}))));
`], { cwd: '/home/user/nimkat/backend' }).toString());
// R-01 backup
const b = runCli(['backup', SRC, ENC]);
const encExists = fs.existsSync(ENC);
const header = encExists ? fs.readFileSync(ENC).subarray(0, 16).toString('latin1') : '';
rec('R-01', 'پشتیبان‌گیری کامل رمزگذاری‌شده', 'CLI موفق؛ فایل با هدر NIMKAT-BACKUP-1 و اندازه >0',
  `code=${b.code} out=${b.out} exists=${encExists} header=${JSON.stringify(header)} bytes=${encExists ? fs.statSync(ENC).size : 0}`,
  b.code === 0 && encExists && header.startsWith('NIMKAT-BACKUP-1'));
// pre-kill snapshot for R-06
const { execFileSync: ef } = await import('node:child_process');
const snap = ef('node', ['-e', `const db=require('better-sqlite3')('${SRC}/nimkat.db',{readonly:true});console.log(db.prepare('SELECT id,status FROM bookings ORDER BY id').all().map(x=>x.id+':'+x.status).join(','))`], { cwd: '/home/user/nimkat/backend' }).toString().trim();
fs.writeFileSync('/tmp/m42-bookings-before-kill.txt', snap);
console.log('snapshot saved:', snap.split(',').length, 'bookings');
// R-02 restore to empty dir
fs.rmSync(REST, { recursive: true, force: true });
const r = runCli(['restore', ENC, REST]);
const srcC = counts(SRC), restC = counts(REST);
const same = JSON.stringify(srcC) === JSON.stringify(restC);
rec('R-02', 'بازیابی روی دیتابیس خالی: تطابق مجموعه داده', 'بازیابی موفق + integrity ok + شمارش همه جدول‌ها برابر',
  `code=${r.code} out=${r.out} same=${same} src=${JSON.stringify(srcC)} restored=${JSON.stringify(restC)}`,
  r.code === 0 && /integrity.*ok|"ok"/.test(r.out) && same);
// R-03 wrong key
fs.rmSync(REST + '-bad', { recursive: true, force: true });
const badKey = { ...env, NIMKAT_BACKUP_KEY: crypto.randomBytes(32).toString('hex') };
const rb = runCli(['restore', ENC, REST + '-bad'], badKey);
const badLeft = fs.existsSync(REST + '-bad');
rec('R-03', 'رد کلید غلط بازیابی', 'خروجی غیرصفر؛ هیچ دایرکتوری بازیابی‌شده‌ای باقی نماند',
  `code=${rb.code} err=${(rb.out || '').slice(0, 120)} targetLeft=${badLeft}`,
  rb.code !== 0 && !badLeft);
const summary = R.reduce((m, x) => (m[x.status] = (m[x.status] || 0) + 1, m), {});
fs.writeFileSync('/tmp/m42-recovery1.json', JSON.stringify({ summary, results: R }, null, 1));
console.log('SUMMARY', JSON.stringify(summary));
