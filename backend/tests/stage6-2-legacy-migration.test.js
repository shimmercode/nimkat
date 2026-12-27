// Stage 6.2 legacy-data migration tests. Every database state change happens in a SEPARATE Node process,
// so "restart after migration" and "repeated migration" are real process boundaries, not in-process state.
// Throwaway secrets are generated per run. No OTP is sent in production mode (booking is exercised in test mode only).
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const BACKEND = path.join(__dirname, '..');
const SECRET = crypto.randomBytes(48).toString('hex');
const SETTINGS_KEY = crypto.randomBytes(32).toString('hex');

function child(code, { dir, env = 'production' }) {
  const r = spawnSync(process.execPath, ['-e', code], {
    cwd: BACKEND, encoding: 'utf8', timeout: 120000,
    env: { ...process.env, NODE_ENV: env, NIMKAT_DATA_DIR: dir, NIMKAT_AUTO_LISTEN: 'false', NIMKAT_SECRET: SECRET, NIMKAT_SETTINGS_KEY: SETTINGS_KEY },
  });
  const line = (r.stdout || '').trim().split('\n').pop();
  if (r.status !== 0) assert.fail(`child exited ${r.status}: ${r.stderr}`);
  return JSON.parse(line);
}

// Loads the real server, runs the public and coupon checks, and reports the database state.
const SNAPSHOT = `
const {app,db}=require('./src/server');
const s=app.listen(0,'127.0.0.1');
s.once('listening',async()=>{
  const base='http://127.0.0.1:'+s.address().port+'/api';
  const j=async(p,opt)=>{const r=await fetch(base+p,opt);return {status:r.status,data:await r.json().catch(()=>null)};};
  const count=t=>{try{return db.prepare('SELECT COUNT(*) n FROM '+t).get().n;}catch(e){return null;}};
  const quote=coupon=>j('/bookings/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({classId:50,sessions:1,people:1,coupon})});
  const out={
    coupons:db.prepare('SELECT code,percent FROM coupons ORDER BY code').all(),
    controls:db.prepare('SELECT code,status,migration_id FROM coupon_controls ORDER BY code').all(),
    flags:db.prepare('SELECT entity,entity_id,flag,migration_id FROM record_flags ORDER BY entity,entity_id,flag').all(),
    migrations:db.prepare('SELECT id,applied_at,summary FROM data_migrations ORDER BY id').all(),
    counts:{teachers:count('teachers'),users:count('users'),classes:count('classes'),settlements:count('settlements'),reviews:count('reviews'),bookings:count('bookings')},
    publicTeachers:(await j('/teachers')).data.teachers.map(t=>({id:t.id,rating:t.rating})),
    teacher1:(await j('/teachers/1')).status,
    teacher50:(await j('/teachers/50')).status,
    teacher1Reviews:(await j('/teachers/1/reviews')).status,
    teacher1Availability:(await j('/teachers/1/availability')).status,
    teacher50Availability:(await j('/teachers/50/availability')).status,
    classesVisible:(await j('/classes')).data.classes.length,
    visibleClassTeachers:(await j('/classes')).data.classes.map(c=>c.teacher_id),
    totalTeachers:(await j('/classes')).data.totalTeachers,
    class1:(await j('/classes/1')).status,
    quoteNone:(await quote(undefined)).status,
    redeemMehr05:require('./src/legacy-data-migration').redeemableCouponPercent(db,'MEHR05'),
    redeemLegit:require('./src/legacy-data-migration').redeemableCouponPercent(db,'LEGIT10'),
    quoteMehr05:await quote('MEHR05'),
    quoteLegit:await quote('LEGIT10'),
  };
  console.log(JSON.stringify(out));
  s.close(); db.close(); process.exit(0);
});`;

const SETUP_LEGACY = `
process.env.NODE_ENV='development';
const {app,db}=require('./src/server');
// A pre-Stage-6.2 installation: development seed already ran (MEHR05, demo teachers, placeholders).
db.prepare("INSERT INTO coupons (code,percent) VALUES ('LEGIT10',10)").run();
db.prepare("INSERT INTO teachers (id,name,title,subject,level,rating,reviews_count,classes_held,students,years,price,session_minutes,badges,about,methods,areas,platform,video,credentials,history,subratings,slots,month_badge) SELECT 50,'مدرس واقعی',title,subject,level,4.5,12,3,3,years,price,session_minutes,badges,about,methods,areas,platform,video,'[]','[]','[]','[]',0 FROM teachers WHERE id=1").run();
// Stage 6.4 (HIDE): real teacher 50 needs an approved application to stay public. Test-only approval.
db.prepare("INSERT INTO users (id,mobile,name,role,subtitle,letter) VALUES (950,'09129500050','مدرس واقعی','teacher','','م')").run();
db.prepare("INSERT INTO teacher_accounts (user_id,teacher_id,status,bio,subject,version,created_at) VALUES (950,50,'approved','ب','ریاضی',1,0)").run();
db.prepare("INSERT INTO classes (id,title,teacher_id,kind,mode,price,capacity,taken,days,time,sessions,session_minutes,subject,grade,rating,reviews_count) VALUES (50,'کلاس واقعی',50,'group','online',100000,10,0,'شنبه','10:00',4,60,'ریاضی','دهم',4,1)").run();
// Remove ONLY the Stage 6.2 tables to reproduce the legacy state. No other row is touched.
db.exec('DROP TABLE coupon_controls; DROP TABLE record_flags; DROP TABLE data_migrations;');
const s=app.listen(0,'127.0.0.1');
s.once('listening',()=>{console.log(JSON.stringify({ok:true,coupons:db.prepare('SELECT code,percent FROM coupons ORDER BY code').all(),teachers:db.prepare('SELECT COUNT(*) n FROM teachers').get().n}));s.close();db.close();process.exit(0);});`;

const BOOK_IN_TEST_MODE = `
const {app,db}=require('./src/server');
const s=app.listen(0,'127.0.0.1');
s.once('listening',async()=>{
  const base='http://127.0.0.1:'+s.address().port+'/api';
  const post=async(p,body,h={})=>{const r=await fetch(base+p,{method:'POST',headers:{'Content-Type':'application/json',...h},body:JSON.stringify(body)});return {status:r.status,data:await r.json().catch(()=>null),cookie:r.headers.getSetCookie()};};
  const mobile='09187654321';
  const req=await post('/auth/otp/request',{mobile});
  const jar={};for(const c of req.cookie){const [p]=c.split(';');const at=p.indexOf('=');jar[p.slice(0,at)]=p.slice(at+1);}
  const ver=await post('/auth/otp/verify',{mobile,code:req.data.devCode},{Cookie:Object.entries(jar).map(([k,v])=>k+'='+v).join('; ')});
  const sess={};for(const c of ver.cookie){const [p]=c.split(';');const at=p.indexOf('=');sess[p.slice(0,at)]=p.slice(at+1);}
  const headers={Cookie:Object.entries(sess).map(([k,v])=>k+'='+v).join('; '),'X-CSRF-Token':sess.nk_csrf};
  const before=db.prepare('SELECT COUNT(*) n FROM bookings').get().n;
  const mehr=await post('/bookings',{classId:50,sessions:1,people:1,coupon:'MEHR05',idempotencyKey:'legacy-mehr05-000000001',method:'wallet'},headers);
  const legit=await post('/bookings',{classId:50,sessions:1,people:1,coupon:'LEGIT10',idempotencyKey:'legacy-legit10-00000001',method:'wallet'},headers);
  console.log(JSON.stringify({bookingMehr05:{status:mehr.status,error:mehr.data&&mehr.data.error,raw:JSON.stringify(mehr.data).slice(0,300)},bookingLegit:{status:legit.status,error:legit.data&&legit.data.error,hasTotal:!!(legit.data&&legit.data.booking)},bookingsBefore:before,bookingsAfterMehr:db.prepare('SELECT COUNT(*) n FROM bookings').get().n,mehrRows:db.prepare("SELECT COUNT(*) n FROM bookings WHERE coupon='MEHR05'").get().n}));
  s.close();db.close();process.exit(0);
});`;

test('legacy installation: MEHR05 is disabled by control row, not deleted; legit coupon, demo teachers and placeholders handled; restart and repeat are stable', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage62-legacy-'));
  try {
    const setup = child(SETUP_LEGACY, { dir, env: 'development' });
    assert.ok(setup.ok);
    assert.deepEqual(setup.coupons.map((c) => c.code), ['LEGIT10', 'MEHR05'], 'legacy DB has MEHR05 and a legitimate coupon');
    assert.equal(setup.teachers, 8, 'legacy DB: 7 demo teachers + 1 real teacher');

    // First production boot after the upgrade (restart #1).
    const first = child(SNAPSHOT, { dir });
    assert.deepEqual(first.coupons, [{ code: 'LEGIT10', percent: 10 }, { code: 'MEHR05', percent: 5 }],
      'historical MEHR05 row kept, LEGIT10 untouched (no rows deleted or rewritten)');
    assert.deepEqual(first.controls, [{ code: 'MEHR05', status: 'disabled', migration_id: 'stage6.2-legacy-data-v1' }],
      'only MEHR05 is disabled; LEGIT10 has no control row');
    const demoHidden = first.flags.filter((f) => f.flag === 'demo_hidden').map((f) => Number(f.entity_id)).sort((a, b) => a - b);
    assert.deepEqual(demoHidden, [1, 2, 3, 4, 5, 6, 7], 'the seven demo teachers are flagged, the real teacher 50 is not');
    assert.ok(first.flags.some((f) => f.flag === 'placeholder_account'), 'placeholder accounts are flagged for audit');
    assert.equal(first.migrations.length, 1);
    assert.equal(first.counts.teachers, 8, 'no teacher row deleted');
    assert.equal(first.counts.settlements, 3, 'settlements preserved');
    assert.equal(first.counts.reviews, 3, 'reviews preserved');
    // 5 seeded classes + 1 visible class for the real teacher 50 added by this fixture (for the coupon checks).
    assert.equal(first.counts.classes, 6, 'classes preserved (5 seeded + 1 fixture class for teacher 50)');

    // Public surfaces: demo teacher and its fabricated rating never appear.
    assert.deepEqual(first.publicTeachers, [{ id: 50, rating: 4.5 }], 'public listing shows only the real teacher');
    assert.equal(first.teacher1, 404, 'demo teacher detail hidden');
    assert.equal(first.teacher1Reviews, 404, 'demo teacher reviews hidden');
    assert.equal(first.teacher1Availability, 404, 'demo teacher availability hidden');
    assert.notEqual(first.teacher50Availability, 404, 'real teacher availability still reachable');
    assert.equal(first.teacher50, 200, 'real teacher detail visible');
    assert.deepEqual(first.visibleClassTeachers, [50], 'only the real teacher 50 class is public; no demo teacher class');
    assert.equal(first.totalTeachers, 1, 'only the real teacher is counted');
    assert.equal(first.class1, 404, 'demo class detail hidden');

    // Direct quote path: MEHR05 refused with the same message as an unknown code; legit coupon still applies.
    assert.equal(first.quoteMehr05.status, 400);
    assert.equal(first.quoteMehr05.data.error, 'کد تخفیف معتبر نیست.');
    assert.equal(first.quoteLegit.status, 200, 'legitimate coupon still redeemable');
    assert.equal(first.quoteLegit.data.coupon_percent, 10);
    assert.equal(first.quoteNone, 200, 'quote without a coupon works');
    assert.equal(first.redeemMehr05, undefined, 'MEHR05 is not redeemable');
    assert.equal(first.redeemLegit, 10, 'LEGIT10 is redeemable');

    // Repeated migration (restart #2): nothing changes, no new migration or flag rows.
    const second = child(SNAPSHOT, { dir });
    assert.deepEqual(second.controls, first.controls, 'repeat run: controls unchanged');
    assert.deepEqual(second.flags, first.flags, 'repeat run: flags unchanged');
    assert.deepEqual(second.migrations, first.migrations, 'repeat run: applied_at not re-stamped');
    assert.deepEqual(second.coupons, first.coupons, 'repeat run: coupons unchanged');
    assert.deepEqual(second.counts, first.counts, 'repeat run: counts unchanged');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('direct booking path (wallet method, test mode, no SMS): MEHR05 refused at quote, no booking row written; legit coupon accepted', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage62-book-'));
  try {
    child(SETUP_LEGACY, { dir, env: 'development' });
    const r = child(BOOK_IN_TEST_MODE, { dir, env: 'test' });
    assert.equal(r.bookingMehr05.status, 400, 'MEHR05 booking refused: '+JSON.stringify(r.bookingMehr05));
    assert.equal(r.bookingMehr05.error, 'کد تخفیف معتبر نیست.');
    assert.equal(r.bookingsAfterMehr, r.bookingsBefore, 'no booking row written for MEHR05');
    assert.equal(r.mehrRows, 0, 'no booking carries MEHR05');
    // The quote runs before scheduling checks, so a legitimate coupon must not produce the coupon refusal here.
    // (The booking then fails on session-time selection, which this request did not supply.) Acceptance is proven by the quote test.
    assert.notEqual(r.bookingLegit.error, 'کد تخفیف معتبر نیست.', 'legitimate coupon is not refused on the booking path');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('fresh production database: no MEHR05 row, no demo teachers, no placeholder flags; MEHR05 control is defensive', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nimkat-stage62-fresh-'));
  try {
    const r = child(SNAPSHOT, { dir });
    assert.deepEqual(r.coupons, [], 'no coupon rows in a fresh production DB');
    assert.deepEqual(r.controls, [{ code: 'MEHR05', status: 'disabled', migration_id: 'stage6.2-legacy-data-v1' }]);
    assert.deepEqual(r.flags, [], 'nothing to flag in a fresh DB');
    assert.deepEqual(r.publicTeachers, [], 'no teachers at all publicly');
    assert.equal(r.redeemMehr05, undefined, 'MEHR05 not redeemable even if a row is re-created later');
    assert.notEqual(r.quoteMehr05.status, 200, 'no quote succeeds with MEHR05');
    assert.equal(r.counts.settlements, 0);
    assert.equal(r.counts.users, 0, 'no users in a fresh production DB');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
