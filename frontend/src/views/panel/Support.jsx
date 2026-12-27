'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../api.js';
import { toast } from '../../utils/toast.js';
import { faNum } from '../../utils/fa.js';
import { IconHeadset, IconChat, IconSend, IconRefresh, IconBook, IconInfo } from '../../components/icons.jsx';
import { Card, CardHead, CardBody, Badge, Button, PageHeader, Breadcrumbs, LoadingState, EmptyState, ErrorState, Field, Textarea } from '../../components/ui/index.js';

const STATUS = {
  bot: { label: 'پاسخ خودکار', tone: 'info' },
  waiting: { label: 'در صف کارشناس', tone: 'warning' },
  answered: { label: 'پاسخ داده شد', tone: 'success' },
  open: { label: 'باز', tone: 'info' },
  closed: { label: 'بسته', tone: 'neutral' },
};

const fmtDate = (t) => {
  try {
    return new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', dateStyle: 'medium', timeStyle: 'short' }).format(t);
  } catch { return ''; }
};

function newClientId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID().replace(/-/g, '').slice(0, 32);
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 18)}`;
}

export default function Support() {
  const [info, setInfo] = useState(null);
  const [articles, setArticles] = useState([]);
  const [threads, setThreads] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [creating, setCreating] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const [showArticles, setShowArticles] = useState(false);
  const listRef = useRef(null);

  const loadThreads = useCallback(async () => {
    const d = await api('/support/threads');
    setThreads(Array.isArray(d.threads) ? d.threads : []);
    return d.threads || [];
  }, []);

  const loadThread = useCallback(async (id) => {
    const d = await api(`/support/threads/${id}`);
    setMessages(Array.isArray(d.messages) ? d.messages : []);
    setActiveId(id);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [inf, art, th] = await Promise.all([
        api('/support/info').catch(() => null),
        api('/support/articles').catch(() => ({ articles: [] })),
        loadThreads(),
      ]);
      setInfo(inf);
      setArticles(Array.isArray(art.articles) ? art.articles : []);
      if (th.length > 0) await loadThread(th[0].id);
      else { setActiveId(null); setMessages([]); }
    } catch (e) {
      setError(e.message || 'دریافت اطلاعات پشتیبانی ممکن نشد.');
    } finally {
      setLoading(false);
    }
  }, [loadThreads, loadThread]);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, activeId]);

  const createThread = async () => {
    setCreating(true);
    try {
      const d = await api('/support/threads', { method: 'POST', body: {} });
      await loadThreads();
      if (d.thread?.id) await loadThread(d.thread.id);
      toast('درخواست پشتیبانی ایجاد شد.');
    } catch (e) {
      toast(e.message || 'ایجاد درخواست ممکن نشد.', 'err');
    } finally {
      setCreating(false);
    }
  };

  const send = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !activeId || sending) return;
    setSending(true);
    try {
      await api(`/support/threads/${activeId}/messages`, { method: 'POST', body: { text, clientId: newClientId() } });
      setDraft('');
      await loadThread(activeId);
    } catch (err) {
      toast(err.message || 'ارسال پیام ممکن نشد.', 'err');
    } finally {
      setSending(false);
    }
  };

  const escalate = async () => {
    if (!activeId || escalating) return;
    setEscalating(true);
    try {
      const d = await api(`/support/threads/${activeId}/escalate`, { method: 'POST', body: {} });
      toast(d.message || 'در صف بررسی کارشناس قرار گرفت.');
      await loadThreads();
      await loadThread(activeId);
    } catch (e) {
      toast(e.message || 'ارجاع به کارشناس ممکن نشد.', 'err');
    } finally {
      setEscalating(false);
    }
  };

  const active = threads.find((t) => t.id === activeId) || null;
  const st = active ? STATUS[active.status] || STATUS.open : null;

  return (
    <div className="nk-page">
      <Breadcrumbs items={[{ label: 'خانه', to: '/' }, { label: 'پشتیبانی' }]} />
      <PageHeader
        eyebrow="پشتیبانی نیمکت"
        title="پشتیبانی"
        desc={info?.greeting || 'پاسخ به پرسش‌ها و پیگیری درخواست‌ها. پیام‌های شما مستقیماً به تیم پشتیبانی می‌رسد.'}
        actions={
          <div className="nk-row">
            <Button variant="outline" icon={IconBook} onClick={() => setShowArticles((v) => !v)}>
              {showArticles ? 'بستن راهنماها' : 'راهنماهای رایج'}
            </Button>
            <Button variant="soft" icon={IconRefresh} onClick={loadAll} loading={loading}>تازه‌سازی</Button>
          </div>
        }
      />

      {showArticles && articles.length > 0 && (
        <Card style={{ marginBottom: 16 }}>
          <CardHead icon={IconBook} title="راهنماهای رایج" />
          <CardBody>
            <div className="nk-grid">
              {articles.map((a) => (
                <article key={a.id} className="nk-card" style={{ boxShadow: 'none', borderStyle: 'dashed' }}>
                  <CardBody>
                    <h3 style={{ fontSize: 15, fontWeight: 900, marginBottom: 8 }}>{a.title}</h3>
                    <p style={{ color: 'var(--muted)', fontSize: 13.5, lineHeight: 1.9 }}>{a.text}</p>
                  </CardBody>
                </article>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {loading ? (
        <LoadingState label="در حال بارگذاری پشتیبانی…" />
      ) : error ? (
        <ErrorState desc={error} onRetry={loadAll} />
      ) : info && info.enabled === false ? (
        <EmptyState icon={IconInfo} title="پشتیبانی موقتاً غیرفعال است" desc="در حال حاضر امکان ثبت درخواست جدید وجود ندارد. لطفاً بعداً دوباره تلاش کنید." />
      ) : (
        <div className="nk-grid" style={{ gridTemplateColumns: 'minmax(0, 1fr) 320px', alignItems: 'start' }}>
          <Card>
            <CardHead
              icon={IconChat}
              title={active ? 'گفتگو با پشتیبانی' : 'درخواست پشتیبانی'}
              sub={active ? `ایجاد شده در ${fmtDate(active.created_at)}` : 'هنوز درخواستی ثبت نشده است'}
              actions={st ? <Badge tone={st.tone} dot>{st.label}</Badge> : null}
            />
            <CardBody>
              {!active ? (
                <EmptyState
                  icon={IconHeadset}
                  title="درخواستی ثبت نشده است"
                  desc="برای شروع گفتگو با پشتیبانی، یک درخواست جدید ایجاد کنید."
                  actions={<Button icon={IconChat} onClick={createThread} loading={creating}>ایجاد درخواست پشتیبانی</Button>}
                />
              ) : (
                <>
                  <div ref={listRef} className="nk-chat-list" aria-live="polite" aria-label="پیام‌های پشتیبانی">
                    {messages.length === 0 && (
                      <p style={{ color: 'var(--muted)', textAlign: 'center', fontSize: 13.5 }}>هنوز پیامی ثبت نشده است. پیام خود را بنویسید.</p>
                    )}
                    {messages.map((m) => (
                      <div key={m.id} className={`nk-msg ${m.kind === 'user' ? 'me' : 'them'}`}>
                        <span className="nk-msg-bubble">{m.text}</span>
                        <span className="nk-msg-meta">{fmtDate(m.created_at)}</span>
                      </div>
                    ))}
                  </div>
                  {active.status !== 'closed' ? (
                    <form onSubmit={send} style={{ marginTop: 14 }}>
                      <Field label="پیام شما" htmlFor="support-msg">
                        <Textarea
                          id="support-msg"
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          placeholder="پرسش یا مشکل خود را بنویسید…"
                          rows={3}
                          maxLength={2000}
                          disabled={sending}
                        />
                      </Field>
                      <div className="nk-row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
                        <span style={{ fontSize: 12, color: 'var(--muted)' }}>{faNum(draft.length)} / {faNum(2000)} نویسه</span>
                        <div className="nk-row">
                          {active.status === 'bot' && (
                            <Button type="button" variant="outline" onClick={escalate} loading={escalating}>ارجاع به کارشناس</Button>
                          )}
                          <Button type="submit" icon={IconSend} loading={sending} disabled={!draft.trim()}>ارسال پیام</Button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <p className="nk-state" style={{ padding: 16 }}>این درخواست بسته شده است. برای پیگیری جدید، درخواست تازه‌ای ایجاد کنید.</p>
                  )}
                </>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHead icon={IconHeadset} title="درخواست‌های من" sub={`${faNum(threads.length)} درخواست`} />
            <CardBody>
              {threads.length === 0 ? (
                <p style={{ color: 'var(--muted)', fontSize: 13.5 }}>درخواستی ثبت نشده است.</p>
              ) : (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                  {threads.map((t) => {
                    const s = STATUS[t.status] || STATUS.open;
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => loadThread(t.id)}
                          aria-current={t.id === activeId ? 'true' : undefined}
                          style={{
                            width: '100%', textAlign: 'start', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8,
                            padding: '10px 12px', borderRadius: 'var(--r-md)', border: `1px solid ${t.id === activeId ? 'var(--primary)' : 'var(--border)'}`,
                            background: t.id === activeId ? 'var(--secondary-50)' : 'var(--card)', cursor: 'pointer', fontFamily: 'inherit',
                          }}
                        >
                          <span style={{ fontSize: 13, fontWeight: 800 }}>{fmtDate(t.created_at)}</span>
                          <Badge tone={s.tone}>{s.label}</Badge>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <Button variant="outline" style={{ marginTop: 12, width: '100%' }} icon={IconChat} onClick={createThread} loading={creating}>
                درخواست جدید
              </Button>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
