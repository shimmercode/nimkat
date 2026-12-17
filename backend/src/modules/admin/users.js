/* M43 (B-42-05): admin account enable/disable.
   - Only admins can list users or change a status (auth + requireRole on every route).
   - Disabling revokes every live session in the same transaction and writes an audit row
     (action, actor, subject, before/after) through the existing settings.audit infrastructure.
   - No record is deleted; no financial or learning data is touched.
   - Disabled accounts are rejected by the auth middleware and at OTP login
     (modules/auth/index.js), so both previous sessions and new logins are blocked. */
function usersAdminModule(app, { db, auth, requireRole, settings, now = Date.now }) {
  const fail = (res, status, error, code) => res.status(status).json({ error, code });

  app.get('/api/admin/users', auth, requireRole('admin'), (req, res) => {
    const before = Number(req.query.before) || Number.MAX_SAFE_INTEGER;
    const rows = db.prepare('SELECT id, mobile, name, role, status, created_at FROM users WHERE id<? ORDER BY id DESC LIMIT 200').all(before);
    res.json({
      users: rows.map((r) => ({ ...r, status: r.status || 'active' })),
      next: rows.length === 200 ? rows[rows.length - 1].id : null,
    });
  });

  app.post('/api/admin/users/:id/status', auth, requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const status = String((req.body || {}).status || '');
    if (!Number.isSafeInteger(id) || id < 1) return fail(res, 404, 'کاربر پیدا نشد.', 'NOT_FOUND');
    if (!['active', 'disabled'].includes(status)) return fail(res, 400, 'وضعیت نامعتبر است؛ فقط active یا disabled پذیرفته می‌شود.', 'INVALID_STATUS');
    if (id === req.user.id && status === 'disabled') return fail(res, 400, 'نمی‌توانید حساب خود را غیرفعال کنید.', 'SELF_DISABLE');
    const target = db.prepare('SELECT id, status FROM users WHERE id=?').get(id);
    if (!target) return fail(res, 404, 'کاربر پیدا نشد.', 'NOT_FOUND');
    const from = target.status || 'active';
    if (from === status) return res.json({ ok: true, user: { id, status }, unchanged: true });
    let sessionsRevoked = 0;
    db.transaction(() => {
      db.prepare('UPDATE users SET status=? WHERE id=?').run(status, id);
      if (status === 'disabled') {
        sessionsRevoked = db.prepare('UPDATE auth_sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL').run(now(), id).changes;
      }
      settings.audit(req.user.id, 'user.status', String(id), { from, to: status, sessionsRevoked });
    })();
    res.json({ ok: true, user: { id, status }, sessionsRevoked });
  });
}

module.exports = { usersAdminModule };
