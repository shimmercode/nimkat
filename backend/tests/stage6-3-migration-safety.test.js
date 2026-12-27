// Stage 6.3 migration safety, against disposable in-memory databases (no production data).
// Covers: demo flags need BOTH id and exact seeded name; name mismatch is never hidden; history is preserved;
// repeated and post-deletion runs cannot reactivate MEHR05; hiddenTeacherIds tolerates ONLY missing tables.
const test = require('node:test');
const assert = require('node:assert/strict');
const Database = require('better-sqlite3');
const { applyLegacyDataMigration, hiddenTeacherIds, redeemableCouponPercent, DEMO_TEACHERS } = require('../src/legacy-data-migration');

function base() {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE teachers (id INTEGER PRIMARY KEY, name TEXT);
    CREATE TABLE coupons (code TEXT PRIMARY KEY, percent INTEGER);
    CREATE TABLE users (id INTEGER PRIMARY KEY, mobile TEXT, name TEXT, role TEXT);
    CREATE TABLE classes (id INTEGER PRIMARY KEY, teacher_id INTEGER);
    CREATE TABLE settlements (id INTEGER PRIMARY KEY, teacher_id INTEGER, amount INTEGER);
  `);
  for (const [id, name] of DEMO_TEACHERS) db.prepare('INSERT INTO teachers (id,name) VALUES (?,?)').run(id, name);
  db.prepare("INSERT INTO teachers (id,name) VALUES (50,'مدرس واقعی')").run();
  // Stage 6.4 (HIDE): a teacher is public only with an approved application. Teacher 50 has one; the others do not.
  db.exec("CREATE TABLE teacher_accounts (user_id INTEGER PRIMARY KEY, teacher_id INTEGER UNIQUE, status TEXT NOT NULL)");
  db.prepare("INSERT INTO teacher_accounts (user_id,teacher_id,status) VALUES (950,50,'approved')").run();
  db.prepare("INSERT INTO coupons (code,percent) VALUES ('MEHR05',5),('LEGIT10',10)").run();
  db.prepare("INSERT INTO classes (id,teacher_id) VALUES (1,1),(2,50)").run();
  db.prepare("INSERT INTO settlements (id,teacher_id,amount) VALUES (1,1,6840000)").run();
  return db;
}

test('demo flag requires BOTH the seeded id and the exact seeded name', () => {
  const db = base();
  // id 3 keeps its seeded name -> flagged. id 1 renamed to a real name -> NOT flagged, reported for owner review.
  db.prepare("UPDATE teachers SET name='مدرس واقعی یک' WHERE id=1").run();
  const r = applyLegacyDataMigration(db, { now: () => 1 });
  assert.ok(r.teachers_hidden.includes(3), 'seeded demo teacher 3 is flagged');
  assert.ok(!r.teachers_hidden.includes(1), 'renamed teacher 1 is not flagged');
  assert.ok(r.needs_review.some((x) => x.id === 1), 'renamed teacher 1 is reported for owner review');
  const flagged = db.prepare("SELECT entity_id FROM record_flags WHERE entity='teacher' AND flag='demo_hidden'").all().map((x) => Number(x.entity_id));
  assert.ok(flagged.includes(3));
  assert.ok(!flagged.includes(1), 'renamed teacher 1 gets no demo flag');
  const hidden = hiddenTeacherIds(db);
  // Teacher 1 is hidden only because it has no approved application (HIDE rule), never because of its id.
  assert.ok(hidden.has(1), 'renamed teacher 1 has no approved application, so it is hidden by the HIDE rule');
  assert.ok(hidden.has(3), 'demo teacher 3 is hidden');
  assert.ok(!hidden.has(50), 'approved teacher 50 is visible');
});

test('an id outside the demo list gets no demo flag, even with a demo-like name; it is hidden only by the approval rule', () => {
  const db = base();
  db.prepare("INSERT INTO teachers (id,name) VALUES (8,'سارا محمدی')").run();
  const r = applyLegacyDataMigration(db, { now: () => 1 });
  assert.ok(!r.teachers_hidden.includes(8), 'no demo flag for id 8');
  assert.ok(hiddenTeacherIds(db).has(8), 'unapproved id 8 is hidden by the HIDE rule');
  db.prepare("INSERT INTO teacher_accounts (user_id,teacher_id,status) VALUES (80,8,'approved')").run();
  assert.ok(!hiddenTeacherIds(db).has(8), 'once approved, id 8 is visible: approval is the only public gate');
});

test('history is preserved: teachers, classes, settlements and coupons keep every row', () => {
  const db = base();
  const before = ['teachers', 'classes', 'settlements', 'coupons'].map((t) => db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n);
  applyLegacyDataMigration(db, { now: () => 1 });
  const after = ['teachers', 'classes', 'settlements', 'coupons'].map((t) => db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n);
  assert.deepEqual(after, before);
  assert.equal(db.prepare('SELECT amount FROM settlements WHERE id=1').get().amount, 6840000, 'settlement value untouched');
});

test('MEHR05 is disabled, not deleted; LEGIT10 remains redeemable', () => {
  const db = base();
  applyLegacyDataMigration(db, { now: () => 1 });
  assert.equal(db.prepare("SELECT COUNT(*) n FROM coupons WHERE code='MEHR05'").get().n, 1, 'historical row kept');
  assert.equal(redeemableCouponPercent(db, 'MEHR05'), undefined);
  assert.equal(redeemableCouponPercent(db, 'LEGIT10'), 10);
});

test('repeated runs are no-ops; a deleted control is re-applied, so a restart cannot reactivate MEHR05', () => {
  const db = base();
  applyLegacyDataMigration(db, { now: () => 1 });
  const second = applyLegacyDataMigration(db, { now: () => 2 });
  assert.deepEqual(second.coupons_disabled, []);
  assert.deepEqual(second.teachers_hidden, []);
  // Someone deletes the control row directly (no API path exists). The next boot's migration restores the block.
  db.prepare("DELETE FROM coupon_controls WHERE code='MEHR05'").run();
  assert.equal(redeemableCouponPercent(db, 'MEHR05'), 5, 'precondition: without the control MEHR05 would redeem');
  applyLegacyDataMigration(db, { now: () => 3 });
  assert.equal(redeemableCouponPercent(db, 'MEHR05'), undefined, 'restart re-applies the disable');
});

test('hiddenTeacherIds: a missing teachers table means no profiles (empty set)', () => {
  const db = new Database(':memory:');
  assert.equal(hiddenTeacherIds(db).size, 0, 'neither teachers nor record_flags exists');
});

test('hiddenTeacherIds: a missing teacher_accounts table fails CLOSED (every profile hidden)', () => {
  const db = new Database(':memory:');
  db.exec('CREATE TABLE teachers (id INTEGER PRIMARY KEY, name TEXT); INSERT INTO teachers VALUES (60,\'مدرس\'),(61,\'مدرس دو\')');
  assert.deepEqual([...hiddenTeacherIds(db)].sort((a, b) => a - b), [60, 61], 'no approval table means no approval exists');
});

test('hiddenTeacherIds tolerates ONLY missing tables; any other database error is rethrown', () => {
  const db = new Database(':memory:');
  db.exec('CREATE TABLE teachers (id INTEGER PRIMARY KEY, name TEXT); INSERT INTO teachers VALUES (60,\'مدرس\')');
  // teacher_accounts exists but lacks the status column: a real schema error must surface, not be swallowed.
  db.exec('CREATE TABLE teacher_accounts (user_id INTEGER, teacher_id INTEGER)');
  assert.throws(() => hiddenTeacherIds(db), /no such column/);
});

test('fresh database with no legacy rows: migration is harmless and hides nothing', () => {
  const db = new Database(':memory:');
  db.exec('CREATE TABLE teachers (id INTEGER PRIMARY KEY, name TEXT); CREATE TABLE coupons (code TEXT PRIMARY KEY, percent INTEGER); CREATE TABLE users (id INTEGER PRIMARY KEY, mobile TEXT, name TEXT, role TEXT)');
  const r = applyLegacyDataMigration(db, { now: () => 1 });
  assert.deepEqual(r.teachers_hidden, []);
  assert.deepEqual(r.coupons_disabled, ['MEHR05'], 'defensive control is recorded even without a MEHR05 row');
  assert.equal(hiddenTeacherIds(db).size, 0);
});
