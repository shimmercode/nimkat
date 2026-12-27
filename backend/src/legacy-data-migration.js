'use strict';
// Stage 6.2 non-destructive legacy data migration.
//
// Contract:
// - Additive only. Creates three new tables and inserts rows into them. It never updates, deletes or
//   rewrites an existing coupon, wallet, settlement, booking, review, class or teacher row.
// - Idempotent and repeatable: INSERT OR IGNORE everywhere; a second run changes nothing.
// - Runs on every boot (db.js), so a restored or upgraded installation is covered without an operator step.
// - Enforcement lives in code paths (coupon quote, public teacher reads), not only in these rows, so
//   the protection holds even if the audit rows are removed by hand.

const { DEFAULT_ACCOUNT_MOBILES } = require('./modules/auth/default-accounts');

const MIGRATION_ID = 'stage6.2-legacy-data-v1';

// Demo coupons that the development fixture seed created. Disabled by control row, never deleted.
const RETIRED_COUPONS = Object.freeze(['MEHR05']);

// Demo teachers created by the development fixture seed, identified by (id, exact name).
// A row whose id matches but whose name differs is NOT hidden; it is reported for owner review.
const DEMO_TEACHERS = Object.freeze([
  [1, 'سارا محمدی'], [2, 'امیر رضایی'], [3, 'نگار سلطانی'], [4, 'کاوه مرادی'],
  [5, 'رضا جعفری'], [6, 'حسین نوری'], [7, 'مریم کاظمی'],
]);

function ensureTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS data_migrations (
      id TEXT PRIMARY KEY, applied_at INTEGER NOT NULL, summary TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS coupon_controls (
      code TEXT PRIMARY KEY, status TEXT NOT NULL CHECK (status IN ('active','disabled')),
      reason TEXT NOT NULL, migration_id TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS record_flags (
      entity TEXT NOT NULL, entity_id TEXT NOT NULL, flag TEXT NOT NULL, reason TEXT NOT NULL,
      migration_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (entity, entity_id, flag));
  `);
}

// Applies the migration. Returns what was newly changed on this run (empty on repeat runs).
function applyLegacyDataMigration(db, { now = Date.now } = {}) {
  ensureTables(db);
  const report = { migration_id: MIGRATION_ID, coupons_disabled: [], teachers_hidden: [], users_flagged: [], needs_review: [] };
  db.transaction(() => {
    const t = now();
    const control = db.prepare('INSERT OR IGNORE INTO coupon_controls (code,status,reason,migration_id,created_at) VALUES (?,?,?,?,?)');
    for (const code of RETIRED_COUPONS) {
      const row = db.prepare('SELECT percent FROM coupons WHERE code=?').get(code);
      const reason = row
        ? `retired demo coupon (percent ${row.percent}); historical rows kept`
        : 'retired demo coupon code; defensive control, no row existed';
      if (control.run(code, 'disabled', reason, MIGRATION_ID, t).changes) report.coupons_disabled.push(code);
    }
    const flag = db.prepare('INSERT OR IGNORE INTO record_flags (entity,entity_id,flag,reason,migration_id,created_at) VALUES (?,?,?,?,?,?)');
    for (const [id, name] of DEMO_TEACHERS) {
      const row = db.prepare('SELECT name FROM teachers WHERE id=?').get(id);
      if (!row) continue;
      if (row.name !== name) {
        report.needs_review.push({ entity: 'teacher', id, reason: 'id matches a demo teacher but the name differs; not hidden' });
        continue;
      }
      if (flag.run('teacher', String(id), 'demo_hidden', 'development fixture teacher with the seeded name', MIGRATION_ID, t).changes) {
        report.teachers_hidden.push(id);
      }
    }
    for (const mobile of DEFAULT_ACCOUNT_MOBILES) {
      for (const u of db.prepare('SELECT id FROM users WHERE mobile=?').all(mobile)) {
        if (flag.run('user', String(u.id), 'placeholder_account', 'placeholder mobile; refused at OTP, session and admin checks', MIGRATION_ID, t).changes) {
          report.users_flagged.push(u.id);
        }
      }
    }
    db.prepare('INSERT OR IGNORE INTO data_migrations (id,applied_at,summary) VALUES (?,?,?)')
      .run(MIGRATION_ID, t, JSON.stringify({ coupons: RETIRED_COUPONS, teachers: DEMO_TEACHERS.map(([id]) => id) }));
  })();
  return report;
}

// Percent for a redeemable general coupon, or undefined. Disabled coupons are not redeemable.
function redeemableCouponPercent(db, code) {
  const row = db.prepare(`SELECT c.percent FROM coupons c
    WHERE c.code=? AND NOT EXISTS (SELECT 1 FROM coupon_controls k WHERE k.code=c.code AND k.status='disabled')`).get(code);
  return row ? row.percent : undefined;
}

// Set of teacher ids that must not appear in any public teacher surface.
// Stage 6.4 owner decision (HIDE): a teacher profile is public ONLY if a teacher application for it has status
// 'approved'. Every other profile is hidden: unlinked legacy profiles, pending and rejected applications.
// Demo-flagged profiles (record_flags demo_hidden) are also hidden. Rows are never deleted or changed.
// Failure policy (fail closed):
//  - teachers table missing  -> no profiles exist, nothing to hide (empty set).
//  - teacher_accounts missing -> no approval can exist, so every profile is hidden.
//  - record_flags missing     -> no demo flags exist yet (the table is created by the migration at boot).
//  - any other database error is rethrown so a genuine fault can never expose a hidden teacher.
function isMissingTable(err) {
  return err && /no such table/.test(String(err.message));
}
function hiddenTeacherIds(db) {
  const ids = new Set();
  try {
    for (const r of db.prepare("SELECT entity_id FROM record_flags WHERE entity='teacher' AND flag='demo_hidden'").all()) ids.add(Number(r.entity_id));
  } catch (e) { if (!isMissingTable(e)) throw e; /* record_flags absent: no demo flags exist yet */ }
  let all;
  try {
    all = db.prepare('SELECT id FROM teachers').all().map((r) => Number(r.id));
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    return ids; // no teachers table: no profiles to hide
  }
  let approved;
  try {
    approved = new Set(db.prepare("SELECT teacher_id FROM teacher_accounts WHERE status='approved' AND teacher_id IS NOT NULL").all().map((r) => Number(r.teacher_id)));
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    approved = new Set(); // no application table: nothing is approved, so every profile stays hidden
  }
  for (const id of all) if (!approved.has(id)) ids.add(id);
  return ids;
}

// Read-only status for operators and tests.
function legacyDataStatus(db) {
  ensureTables(db);
  return {
    migrations: db.prepare('SELECT id,applied_at FROM data_migrations ORDER BY id').all(),
    coupon_controls: db.prepare('SELECT code,status,migration_id FROM coupon_controls ORDER BY code').all(),
    record_flags: db.prepare('SELECT entity,entity_id,flag FROM record_flags ORDER BY entity,entity_id').all(),
    coupons_present: db.prepare('SELECT code,percent FROM coupons ORDER BY code').all(),
  };
}

module.exports = { MIGRATION_ID, RETIRED_COUPONS, DEMO_TEACHERS, applyLegacyDataMigration, redeemableCouponPercent, hiddenTeacherIds, legacyDataStatus };
