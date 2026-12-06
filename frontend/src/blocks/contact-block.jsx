'use client';
/* Public contact form block (S8 builder six-pack #12) — posts to /api/contact.
   Validation mirrors the server; server remains the source of truth. */
import { useState } from 'react';
import { api } from '../api.js';
import { toast } from '../utils/toast.js';
import { IconCheck } from '../components/icons.jsx';

const faDigits = (s) => String(s || '').replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[^0-9]/g, '');

export function ContactFormBlock({ node }) {
  const d = node.props;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const digits = faDigits(phone);
    if (name.trim().length < 2) { toast('نام را کامل بنویسید', 'err'); return; }
    if (digits && (digits.length !== 11 || !digits.startsWith('09'))) { toast('شماره موبایل ۱۱ رقمی معتبر وارد کنید', 'err'); return; }
    if (message.trim().length < 10) { toast('متن پیام حداقل ۱۰ کاراکتر است', 'err'); return; }
    setBusy(true);
    try {
      await api('/contact', { method: 'POST', body: { name: name.trim(), phone: digits, message: message.trim() } });
      setSent(true);
      toast('پیام شما ثبت شد؛ به‌زودی پاسخ می‌دهیم ✓');
    } catch (err) {
      toast(err.message || 'ارسال پیام انجام نشد', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section-tight" id={d.anchor || 'contact'}>
      <div className="container" style={{ maxWidth: 720 }}>
        {d.heading ? (
          <div className="section-head" style={{ justifyContent: 'center', textAlign: 'center' }}>
            <div className="titles">
              {d.eyebrow ? <span className="eyebrow">{d.eyebrow}</span> : null}
              <h2 className="section-title">{d.heading}</h2>
              {d.sub ? <p className="section-sub">{d.sub}</p> : null}
            </div>
          </div>
        ) : null}
        {sent ? (
          <div className="card-soft" role="status" style={{ padding: 26, textAlign: 'center', borderColor: 'rgba(10,104,71,.4)', background: 'var(--secondary-50)' }}>
            <b style={{ fontSize: 16, color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <IconCheck size={20} /> پیام شما با موفقیت ثبت شد
            </b>
            <p className="t-small t-muted" style={{ marginTop: 8, lineHeight: 2 }}>کارشناس‌های نیمکت از ۸ صبح تا ۸ شب پاسخگو هستند.</p>
          </div>
        ) : (
          <form className="card-soft nk-contact-form" onSubmit={submit} noValidate>
            <label className="insp-col">
              <span className="field-label">نام و نام خانوادگی</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
            </label>
            <label className="insp-col">
              <span className="field-label">شماره موبایل (اختیاری)</span>
              <input className="input num" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="۰۹۱۲ ۰۰۰ ۰۰۰۰" style={{ direction: 'ltr', textAlign: 'right' }} />
            </label>
            <label className="insp-col">
              <span className="field-label">متن پیام</span>
              <textarea className="input" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} required minLength={10} maxLength={2000} />
            </label>
            <div>
              <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'در حال ارسال…' : d.submitLabel || 'ارسال پیام'}</button>
            </div>
            <p className="field-hint">پاسخ‌گویی از ۸ صبح تا ۸ شب؛ برای تماس تلفنی <b className="num">۰۲۱-۹۱۰۰۴۵۶۰</b>.</p>
          </form>
        )}
      </div>
    </section>
  );
}

export const contactFormSpec = {
  type: 'contact-form', label: 'فرم تماس با ما', category: 'کاربردی',
  defaults: {
    eyebrow: 'ارتباط با نیمکت', heading: 'پیامتان را بنویسید',
    sub: 'کارشناس‌های ما در سریع‌ترین زمان پاسخ می‌دهند.',
    submitLabel: 'ارسال پیام',
  },
  fields: [
    { key: 'eyebrow', label: 'عنوان کوچک', type: 'text' },
    { key: 'heading', label: 'عنوان', type: 'text' },
    { key: 'sub', label: 'توضیح', type: 'textarea' },
    { key: 'submitLabel', label: 'متن دکمهٔ ارسال', type: 'text' },
  ],
};
