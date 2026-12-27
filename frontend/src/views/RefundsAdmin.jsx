'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { toast } from '../utils/toast.js';
import { faNum, faPrice } from '../utils/fa.js';
import { IconWallet, IconCheck, IconX, IconRefresh } from '../components/icons.jsx';
import { Card, CardHead, CardBody, Badge, Button, PageHeader, Breadcrumbs, LoadingState, EmptyState, ErrorState, Field, Textarea, Modal } from '../components/ui/index.js';

const STATUS = {
  pending: { label: 'در انتظار بررسی', tone: 'warning' },
  credited: { label: 'بازپرداخت شد', tone: 'success' },
  rejected: { label: 'رد شد', tone: 'danger' },
};

const fmtDate = (t) => {
  if (!t) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', dateStyle: 'medium', timeStyle: 'short' }).format(t);
  } catch { return String(t); }
};

export default function RefundsAdmin() {
  const [refunds, setRefunds] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewing, setReviewing] = useState(null);
  const [decision, setDecision] = useState('credited');
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async (off, append = false) => {
    setLoading(true);
    setError('');
    try {
      const d = await api(`/admin/refunds?offset=${off}`);
      const rows = Array.isArray(d.refunds) ? d.refunds : [];
      setRefunds((prev) => (append ? [...prev, ...rows] : rows));
      setHasMore(Boolean(d.hasMore));
      setOffset(off);
    } catch (e) {
      setError(e.message || 'دریافت درخواست‌های بازپرداخت ممکن نشد.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(0); }, [load]);

  const openReview = (r) => {
    setReviewing(r);
    setDecision('credited');
    setNote('');
    setNoteError('');
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewing || submitting) return;
    const clean = note.trim();
    if (clean.length < 10) { setNoteError('توضیح بررسی باید حداقل ۱۰ نویسه باشد.'); return; }
    setNoteError('');
    setSubmitting(true);
    try {
      await api(`/admin/refunds/${reviewing.id}/review`, { method: 'POST', body: { decision, note: clean } });
      toast(decision === 'credited' ? 'بازپرداخت به کیف پول کاربر ثبت شد.' : 'درخواست بازپرداخت رد شد.');
      setReviewing(null);
      await load(0);
    } catch (err) {
      toast(err.message || 'ثبت بررسی ممکن نشد.', 'err');
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCount = refunds.filter((r) => r.status === 'pending').length;
  const creditedTotal = refunds.filter((r) => r.status === 'credited').reduce((s, r) => s + (r.amount_toman || 0), 0);

  return (
    <div className="nk-page">
      <Breadcrumbs items={[{ label: 'مدیریت', to: '/admin/analytics' }, { label: 'بازپرداخت‌ها' }]} />
      <PageHeader
        eyebrow="مدیریت مالی"
        title="بازپرداخت‌ها"
        desc="بررسی درخواست‌های بازپرداخت رزروها. تأیید درخواست، مبلغ را از حساب امانی به کیف پول کاربر منتقل می‌کند و در دفتر کل ثبت می‌شود."
        actions={<Button variant="soft" icon={IconRefresh} onClick={() => load(0)} loading={loading}>تازه‌سازی</Button>}
      />

      <div className="nk-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', marginBottom: 16 }}>
        <Card><CardBody><div className="nk-stat"><span className="nk-stat-ico"><IconWallet size={20} /></span><div><b>{faNum(pendingCount)}</b><span>در انتظار بررسی</span></div></div></CardBody></Card>
        <Card><CardBody><div className="nk-stat"><span className="nk-stat-ico accent"><IconCheck size={20} /></span><div><b>{faPrice(creditedTotal)} تومان</b><span>بازپرداخت‌های تأییدشده</span></div></div></CardBody></Card>
        <Card><CardBody><div className="nk-stat"><span className="nk-stat-ico"><IconX size={20} /></span><div><b>{faNum(refunds.length)}</b><span>درخواست در این صفحه</span></div></div></CardBody></Card>
      </div>

      {loading && refunds.length === 0 ? (
        <LoadingState label="در حال بارگذاری درخواست‌ها…" />
      ) : error ? (
        <ErrorState desc={error} onRetry={() => load(0)} />
      ) : refunds.length === 0 ? (
        <EmptyState icon={IconWallet} title="درخواستی ثبت نشده است" desc="هنوز هیچ درخواست بازپرداختی ثبت نشده است." />
      ) : (
        <Card>
          <CardBody>
            <div className="nk-table-wrap">
              <table className="nk-table">
                <caption>درخواست‌های بازپرداخت رزروها</caption>
                <thead>
                  <tr>
                    <th scope="col">شناسه رزرو</th>
                    <th scope="col">کاربر</th>
                    <th scope="col">مبلغ</th>
                    <th scope="col">دلیل درخواست</th>
                    <th scope="col">وضعیت</th>
                    <th scope="col">تاریخ ثبت</th>
                    <th scope="col">اقدام</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((r) => {
                    const s = STATUS[r.status] || { label: r.status, tone: 'neutral' };
                    return (
                      <tr key={r.id}>
                        <td>{faNum(r.booking_id)}</td>
                        <td>{faNum(r.user_id)}</td>
                        <td>{faPrice(r.amount_toman)} تومان</td>
                        <td style={{ maxWidth: 260 }}><span className="nk-truncate" title={r.reason}>{r.reason}</span></td>
                        <td><Badge tone={s.tone} dot>{s.label}</Badge></td>
                        <td>{fmtDate(r.created_at)}</td>
                        <td>
                          {r.status === 'pending' ? (
                            <Button size="sm" variant="outline" onClick={() => openReview(r)}>بررسی</Button>
                          ) : (
                            <span style={{ fontSize: 12, color: 'var(--muted)' }}>{r.note ? 'بررسی‌شده' : '—'}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {hasMore && (
              <div style={{ textAlign: 'center', marginTop: 16 }}>
                <Button variant="outline" onClick={() => load(offset + 100, true)} loading={loading}>درخواست‌های بیشتر</Button>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      <Modal open={Boolean(reviewing)} onClose={() => setReviewing(null)} title="بررسی درخواست بازپرداخت">
        {reviewing && (
          <form onSubmit={submitReview}>
            <dl className="nk-meta">
              <div><dt>رزرو</dt><dd>{faNum(reviewing.booking_id)}</dd></div>
              <div><dt>کاربر</dt><dd>{faNum(reviewing.user_id)}</dd></div>
              <div><dt>مبلغ</dt><dd>{faPrice(reviewing.amount_toman)} تومان</dd></div>
              <div><dt>دلیل</dt><dd>{reviewing.reason}</dd></div>
            </dl>
            <Field label="تصمیم" htmlFor="refund-decision">
              <select id="refund-decision" className="nk-select" value={decision} onChange={(e) => setDecision(e.target.value)}>
                <option value="credited">تأیید و بازپرداخت به کیف پول</option>
                <option value="rejected">رد درخواست</option>
              </select>
            </Field>
            <Field label="توضیح بررسی" htmlFor="refund-note" required hint="این توضیح در پرونده درخواست ثبت می‌شود." error={noteError || undefined}>
              <Textarea
                id="refund-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="دلیل تصمیم را بنویسید (حداقل ۱۰ نویسه)…"
                invalid={Boolean(noteError)}
              />
            </Field>
            <div className="nk-row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
              <Button type="button" variant="ghost" onClick={() => setReviewing(null)}>انصراف</Button>
              <Button type="submit" variant={decision === 'credited' ? 'primary' : 'danger'} loading={submitting}>
                {decision === 'credited' ? 'تأیید بازپرداخت' : 'رد درخواست'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
