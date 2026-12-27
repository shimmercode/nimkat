'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { faNum } from '../utils/fa.js';
import { IconFile, IconEdit, IconRefresh, IconArrowLeft, IconCheck } from '../components/icons.jsx';
import { editablePages } from '../blocks/pageSchemas.js';
import { Card, CardHead, CardBody, Badge, Button, PageHeader, Breadcrumbs, LoadingState, EmptyState, ErrorState } from '../components/ui/index.js';

const STATUS = {
  published: { label: 'منتشرشده', tone: 'success' },
  draft: { label: 'پیش‌نویس', tone: 'warning' },
};

const fmtDate = (t) => {
  if (!t) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', dateStyle: 'medium', timeStyle: 'short' }).format(t);
  } catch { return String(t); }
};

export default function EditorHome() {
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const d = await api('/pages');
      setPages(Array.isArray(d.pages) ? d.pages : []);
    } catch (e) {
      setError(e.message || 'دریافت فهرست صفحات ممکن نشد.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const bySlug = new Map(pages.map((p) => [p.slug, p]));
  const published = pages.filter((p) => p.status === 'published').length;

  return (
    <div className="nk-page">
      <Breadcrumbs items={[{ label: 'مدیریت', to: '/admin/analytics' }, { label: 'ویرایشگر صفحات' }]} />
      <PageHeader
        eyebrow="مدیریت محتوا"
        title="ویرایشگر صفحات"
        desc="صفحات قابل ویرایش سایت. هر صفحه را در ویرایشگر باز کنید، تغییرات را ذخیره و منتشر کنید. نسخه‌های قبلی هر صفحه قابل بازیابی است."
        actions={<Button variant="soft" icon={IconRefresh} onClick={load} loading={loading}>تازه‌سازی</Button>}
      />

      <div className="nk-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', marginBottom: 16 }}>
        <Card><CardBody><div className="nk-stat"><span className="nk-stat-ico"><IconFile size={20} /></span><div><b>{faNum(pages.length)}</b><span>صفحه ثبت‌شده</span></div></div></CardBody></Card>
        <Card><CardBody><div className="nk-stat"><span className="nk-stat-ico accent"><IconCheck size={20} /></span><div><b>{faNum(published)}</b><span>منتشرشده</span></div></div></CardBody></Card>
        <Card><CardBody><div className="nk-stat"><span className="nk-stat-ico"><IconEdit size={20} /></span><div><b>{faNum(editablePages.length)}</b><span>قالب قابل ویرایش</span></div></div></CardBody></Card>
      </div>

      {loading ? (
        <LoadingState label="در حال بارگذاری صفحات…" />
      ) : error ? (
        <ErrorState desc={error} onRetry={load} />
      ) : (
        <Card>
          <CardHead icon={IconFile} title="صفحات سایت" sub="برای ویرایش، صفحه را باز کنید" />
          <CardBody>
            <div className="nk-table-wrap">
              <table className="nk-table">
                <caption>فهرست صفحات قابل ویرایش</caption>
                <thead>
                  <tr>
                    <th scope="col">صفحه</th>
                    <th scope="col">مسیر عمومی</th>
                    <th scope="col">وضعیت</th>
                    <th scope="col">آخرین ویرایش</th>
                    <th scope="col">اقدام</th>
                  </tr>
                </thead>
                <tbody>
                  {editablePages.map((p) => {
                    const row = bySlug.get(p.slug);
                    const s = row ? STATUS[row.status] || { label: row.status, tone: 'neutral' } : { label: 'ثبت نشده', tone: 'neutral' };
                    return (
                      <tr key={p.slug}>
                        <td style={{ fontWeight: 800 }}>{p.title}</td>
                        <td dir="ltr" style={{ textAlign: 'end', fontSize: 13 }}>{p.href}</td>
                        <td><Badge tone={s.tone} dot>{s.label}</Badge></td>
                        <td>{row ? fmtDate(row.updated_at) : '—'}</td>
                        <td>
                          <div className="nk-row">
                            <Button size="sm" to={`/editor/${p.slug}`} icon={IconEdit}>ویرایش</Button>
                            {p.href && <Button size="sm" variant="ghost" href={p.href} icon={IconArrowLeft}>مشاهده</Button>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
