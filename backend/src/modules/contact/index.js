/* Contact messages: public submission endpoint (validated + rate limited) and admin listing. */
module.exports = function registerContactRoutes(app, { db, auth, requireRole }) {
  db.exec(`CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT DEFAULT '',
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    ip TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
  )`);

  const WINDOW_MS = 10 * 60 * 1000;
  const LIMIT = Math.max(1, Number(process.env.CONTACT_RATE_LIMIT || 5));
  const hits = new Map();
  const clean = (now) => { for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k); };
  // S8-UX-020: key on the trust-proxy-aware client address (req.ip), never on
  // client-supplied header entries. With TRUST_PROXY=1 the effective address is
  // the one appended by the trusted edge (rightmost XFF entry), so spoofed
  // client-supplied XFF/X-Real-IP values cannot rotate the rate-limit bucket.
  const clientKey = (req) => String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);

  app.post('/api/contact', (req, res) => {
    const now = Date.now();
    clean(now);
    const key = clientKey(req);
    const hit = hits.get(key) || { count: 0, resetAt: now + WINDOW_MS };
    if (hit.count >= LIMIT) return res.status(429).json({ error: 'تعداد پیام‌های ارسالی زیاد است؛ کمی بعد دوباره تلاش کنید.' });

    const name = String(req.body?.name || '').trim();
    const phoneRaw = String(req.body?.phone || '').trim();
    const message = String(req.body?.message || '').trim();
    const digits = phoneRaw.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[^0-9]/g, '');

    if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'نام باید بین ۲ تا ۸۰ کاراکتر باشد.' });
    if (phoneRaw && (digits.length !== 11 || !digits.startsWith('09'))) return res.status(400).json({ error: 'شماره موبایل ۱۱ رقمی معتبر وارد کنید.' });
    if (message.length < 10 || message.length > 2000) return res.status(400).json({ error: 'متن پیام باید بین ۱۰ تا ۲۰۰۰ کاراکتر باشد.' });

    hit.count += 1;
    hits.set(key, hit);
    db.prepare('INSERT INTO contact_messages (name, phone, message, ip) VALUES (?,?,?,?)').run(name, digits, message, key);
    res.json({ ok: true });
  });

  app.get('/api/contact-messages', auth, requireRole('admin'), (req, res) => {
    res.json({ messages: db.prepare('SELECT id, name, phone, message, status, created_at FROM contact_messages ORDER BY id DESC LIMIT 200').all() });
  });
};
