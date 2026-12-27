#!/usr/bin/env node
// Stage 6.3 READ-ONLY inventory of teacher profiles for the unlinked-legacy visibility decision.
// Opens the database read-only (readonly + query_only). Writes nothing. Prints JSON to stdout.
// Usage: node scripts/teacher-visibility-inventory.js <path-to-nimkat.db>
const path = require('node:path');
const fs = require('node:fs');
const Database = require('better-sqlite3');

const file = process.argv[2];
if (!file || !fs.existsSync(file)) {
  console.error('usage: node scripts/teacher-visibility-inventory.js <path-to-nimkat.db> (file must exist)');
  process.exit(2);
}
const db = new Database(path.resolve(file), { readonly: true, fileMustExist: true });
db.pragma('query_only = ON');

const has = (table) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
const count = (sql, ...args) => {
  try { return db.prepare(sql).get(...args).n; } catch (e) {
    if (/no such table/.test(e.message)) return null; // table absent in this schema version: reported as null, not 0
    throw e;
  }
};

const flagged = has('record_flags')
  ? new Set(db.prepare("SELECT entity_id FROM record_flags WHERE entity='teacher' AND flag='demo_hidden'").all().map((r) => String(r.entity_id)))
  : new Set();

const apps = has('teacher_accounts')
  ? db.prepare('SELECT user_id, teacher_id, status FROM teacher_accounts').all()
  : [];
const appsByTeacher = new Map();
for (const a of apps) {
  if (a.teacher_id == null) continue;
  const list = appsByTeacher.get(a.teacher_id) || [];
  list.push(a);
  appsByTeacher.set(a.teacher_id, list);
}

const teachers = db.prepare('SELECT id, name FROM teachers ORDER BY id').all();
const teacherIds = new Set(teachers.map((t) => t.id));

const profiles = teachers.map((t) => {
  const linked = appsByTeacher.get(t.id) || [];
  let applicationStatus;
  let category;
  if (linked.length === 0) { applicationStatus = 'none'; category = 'unlinked-no-application'; }
  else if (linked.length > 1) { applicationStatus = 'multiple'; category = 'inconsistent-multiple-applications'; }
  else { applicationStatus = linked[0].status; category = `linked-${linked[0].status}`; }
  const isDemo = flagged.has(String(t.id));
  const history = {
    classes: count('SELECT COUNT(*) n FROM classes WHERE teacher_id=?', t.id),
    class_occurrences: count('SELECT COUNT(*) n FROM class_occurrences WHERE teacher_id=?', t.id),
    bookings: count('SELECT COUNT(*) n FROM bookings WHERE class_id IN (SELECT id FROM classes WHERE teacher_id=?)', t.id),
    reviews: count('SELECT COUNT(*) n FROM reviews WHERE teacher_id=?', t.id),
    settlements: count('SELECT COUNT(*) n FROM settlements WHERE teacher_id=?', t.id),
  };
  return { id: t.id, name: t.name, demo_flagged: isDemo, application_status: applicationStatus, category, history };
});

const summary = {};
for (const p of profiles) summary[p.category] = (summary[p.category] || 0) + 1;

// Inconsistent records that do not map to a profile.
const orphanApplications = apps.filter((a) => a.teacher_id == null || !teacherIds.has(a.teacher_id))
  .map((a) => ({ user_id: a.user_id, teacher_id: a.teacher_id, status: a.status }));
const teacherRoleUsersWithoutApplication = has('users')
  ? db.prepare("SELECT u.id, u.role FROM users u WHERE u.role='teacher' AND u.id NOT IN (SELECT user_id FROM teacher_accounts)").all()
    .map((u) => ({ user_id: u.id }))
  : [];

const out = {
  database: path.basename(file),
  profile_count: profiles.length,
  summary_by_category: summary,
  demo_flagged_profiles: profiles.filter((p) => p.demo_flagged).map((p) => p.id),
  unlinked_profiles_with_history: profiles.filter((p) => p.category === 'unlinked-no-application'
    && Object.values(p.history).some((v) => v > 0)).map((p) => ({ id: p.id, history: p.history })),
  orphan_applications: orphanApplications,
  teacher_role_users_without_application: teacherRoleUsersWithoutApplication,
  profiles,
};
console.log(JSON.stringify(out, null, 2));
db.close();
