#!/usr/bin/env node
// Stage 6.1: READ-ONLY account and seed-residue audit. Opens the database read-only and changes nothing.
//   NIMKAT_DATA_DIR=/path node scripts/audit-accounts.js  > report.json
// Output contains masked mobiles only (first 4 and last 2 digits). Session tokens and hashes are never read.
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const { isDefaultAccountMobile } = require('../src/modules/auth/default-accounts');

const DATA_DIR = process.env.NIMKAT_DATA_DIR || path.join(__dirname, '..', 'data');
const file = path.join(DATA_DIR, 'nimkat.db');

function audit(db, now = Date.now()) {
  const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name));
  const has = (t) => tables.has(t);
  const mask = (m) => `${String(m).slice(0, 4)}***${String(m).slice(-2)}`;
  const count = (sql, ...args) => (has(sql.match(/FROM (\w+)/)[1]) ? db.prepare(sql).get(...args).n : null);

  const users = db.prepare('SELECT id, role, mobile FROM users').all();
  const usersById = new Map(users.map((u) => [u.id, u]));
  const byRole = {};
  for (const u of users) byRole[u.role] = (byRole[u.role] || 0) + 1;

  // Active sessions: not revoked and refresh not expired. Counted per user, never reading token material.
  const sessionCount = new Map();
  if (has('auth_sessions')) {
    for (const s of db.prepare('SELECT user_id, refresh_expires, revoked_at FROM auth_sessions').all()) {
      if (s.revoked_at == null && s.refresh_expires > now) sessionCount.set(s.user_id, (sessionCount.get(s.user_id) || 0) + 1);
    }
  }
  const sessionsFor = (id) => sessionCount.get(id) || 0;

  const teacherApps = new Map();
  if (has('teacher_accounts')) {
    for (const a of db.prepare('SELECT user_id, status, teacher_id FROM teacher_accounts').all()) teacherApps.set(a.user_id, a);
  }

  // Parent links and invitations.
  const links = has('parent_links') ? db.prepare('SELECT id, parent_id, student_id, scopes, status FROM parent_links').all() : [];
  const invitations = has('parent_invitations') ? db.prepare('SELECT id, student_id, expires_at, used_at, revoked_at FROM parent_invitations').all() : [];

  const teachers = users.filter((u) => u.role === 'teacher').map((u) => {
    const app = teacherApps.get(u.id);
    const status = app ? app.status : 'none';
    return {
      id: u.id, mobile: mask(u.mobile), placeholder: isDefaultAccountMobile(u.mobile),
      application_status: status,
      teacher_capability: status === 'approved' ? 'allowed' : 'blocked (TEACHER_NOT_APPROVED)',
      active_sessions: sessionsFor(u.id),
    };
  });

  const parents = users.filter((u) => u.role === 'parent').map((u) => {
    const mine = links.filter((l) => l.parent_id === u.id);
    return {
      id: u.id, mobile: mask(u.mobile), placeholder: isDefaultAccountMobile(u.mobile),
      active_sessions: sessionsFor(u.id),
      links: mine.map((l) => ({
        link_id: l.id, student_id: l.student_id, status: l.status,
        student_exists: usersById.has(l.student_id), student_role: usersById.get(l.student_id)?.role ?? null,
      })),
    };
  });

  const admins = users.filter((u) => u.role === 'admin').map((u) => ({
    id: u.id, mobile: mask(u.mobile), placeholder: isDefaultAccountMobile(u.mobile), active_sessions: sessionsFor(u.id),
  }));

  // Invalid or expired relationships (reported, not repaired).
  const issues = [];
  for (const l of links) {
    const parent = usersById.get(l.parent_id);
    const student = usersById.get(l.student_id);
    if (l.status === 'active' && (!parent || parent.role !== 'parent')) issues.push({ kind: 'active_link_parent_not_parent_role', link_id: l.id });
    if (l.status === 'active' && (!student || student.role !== 'student')) issues.push({ kind: 'active_link_student_missing_or_not_student', link_id: l.id });
    if (l.status === 'active' && parent && isDefaultAccountMobile(parent.mobile)) issues.push({ kind: 'active_link_placeholder_parent', link_id: l.id });
  }
  const expiredOpen = invitations.filter((i) => !i.used_at && !i.revoked_at && i.expires_at < now).length;
  const openValid = invitations.filter((i) => !i.used_at && !i.revoked_at && i.expires_at >= now).length;
  for (const u of users) {
    if (u.role === 'teacher' && (teacherApps.get(u.id)?.status !== 'approved') && sessionsFor(u.id) > 0) {
      issues.push({ kind: 'unapproved_teacher_with_active_session', user_id: u.id });
    }
  }

  // Seed residue: fixture-era rows that a production database may still contain. Counts only, no content.
  const seedResidue = {
    placeholder_users: users.filter((u) => isDefaultAccountMobile(u.mobile)).map((u) => ({ id: u.id, role: u.role, mobile: mask(u.mobile), active_sessions: sessionsFor(u.id) })),
    demo_coupon_MEHR05: has('coupons') ? db.prepare("SELECT COUNT(*) n FROM coupons WHERE code='MEHR05'").get().n : null,
    demo_wallet_opening_rows: has('wallet_tx') ? db.prepare("SELECT COUNT(*) n FROM wallet_tx WHERE desc='موجودی اولیهٔ کیف پول'").get().n : null,
    settlements_rows: count('SELECT COUNT(*) n FROM settlements'),
    sample_teachers_rows: count('SELECT COUNT(*) n FROM teachers'),
    sample_classes_rows: count('SELECT COUNT(*) n FROM classes'),
    sample_reviews_rows: count('SELECT COUNT(*) n FROM reviews'),
  };

  return {
    schema_tables_present: { teacher_accounts: has('teacher_accounts'), parent_links: has('parent_links'), auth_sessions: has('auth_sessions') },
    users_by_role: byRole,
    admins,
    teachers,
    parents,
    teacher_role_without_approval: teachers.filter((t) => t.application_status !== 'approved').map((t) => ({ id: t.id, mobile: t.mobile, application_status: t.application_status })),
    parent_role: parents.map((p) => ({ id: p.id, mobile: p.mobile })),
    default_placeholder_accounts: users.filter((u) => isDefaultAccountMobile(u.mobile)).map((u) => ({ id: u.id, role: u.role, mobile: mask(u.mobile) })),
    admin_role: admins.map((a) => ({ id: a.id, mobile: a.mobile, placeholder: a.placeholder })),
    parent_invitations: { open_valid: openValid, expired_unused: expiredOpen, total: invitations.length },
    parent_links_total: links.length,
    active_sessions_total: [...sessionCount.values()].reduce((a, b) => a + b, 0),
    relationship_issues: issues,
    seed_residue: seedResidue,
  };
}

if (require.main === module) {
  if (!fs.existsSync(file)) { console.error('audit-accounts: database not found'); process.exitCode = 1; }
  else {
    const db = new Database(file, { readonly: true, fileMustExist: true });
    try {
      const report = audit(db);
      console.log(JSON.stringify(report, null, 2));
    } finally { db.close(); }
  }
}

module.exports = { audit };
