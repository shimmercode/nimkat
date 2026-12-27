'use client';
import { useState, useEffect } from 'react';
import { Link, useNavigate } from '../../routing/navigation';
import { api } from '../../api.js';
import { toast } from '../../utils/toast.js';
import {
  IconWallet, IconBook, IconStar, IconUsers, IconBulb, IconUpload, IconPlus,
  IconArrowLeft, IconVideo, IconCheck, IconInfo, IconCap, IconMedal,
  IconCrown, IconCalendar,
} from '../../components/icons.jsx';
import { faNum, faPrice } from '../../utils/fa.js';

const fmtDay = (t) => {
  try {
    return new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', weekday: 'long', day: 'numeric', month: 'long' }).format(t);
  } catch { return ''; }
};
const fmtTime = (t) => faNum(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', hour12: false }).format(t));
const isSameDay = (t) => new Date(t).toDateString() === new Date().toDateString();

export default function TeacherHome() {
  const navigate = useNavigate();
  const [tipOpen, setTipOpen] = useState(true);
  const [reqStatus, setReqStatus] = useState('');
  const [reqForm, setReqForm] = useState({
    'درس': '',
    'نام دوره': '',
    'تعداد جلسات': '',
    'حداقل / حداکثر فراگیر': '',
    'شروع': '',
    'مدت هر جلسه': '',
    'بازه‌ی قیمت پیشنهادی': '',
  });
  // Real data only. Each value is null until its endpoint answers.
  const [overview, setOverview] = useState(null);     // GET /api/panel/overview
  const [application, setApplication] = useState(null); // GET /api/teacher/application
  const [wallet, setWallet] = useState(null);         // GET /api/earnings
  const [reviewData, setReviewData] = useState(null); // GET /api/teachers/:teacherId/reviews (published only)
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [ov, app, earn] = await Promise.all([
          api('/panel/overview'),
          api('/teacher/application'),
          api('/earnings'),
        ]);
        if (!alive) return;
        setOverview(ov);
        setApplication(app.application || null);
        setWallet(earn);
        const tid = app.application?.teacher_id;
        if (tid) {
          const rv = await api(`/teachers/${tid}/reviews`);
          if (alive) setReviewData(rv);
        }
      } catch (e) {
        if (alive) setLoadError(e.message || 'دریافت اطلاعات داشبورد ممکن نشد.');
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Derived from real responses.
  const userName = overview?.user?.name?.split(' ')[0] || '';
  const upcoming = overview?.upcoming || [];
  const todayRows = upcoming
    .filter((u) => isSameDay(u.starts_at))
    .map((u) => {
      const now = Date.now();
      const mins = Math.round((u.starts_at - now) / 60000);
      const done = u.ends_at < now;
      return {
        id: u.id,
        time: fmtTime(u.starts_at),
        end: fmtTime(u.ends_at),
        title: u.title,
        sub: [u.mode, u.platform].filter(Boolean).join(' · '),
        state: done ? 'done' : mins <= 60 ? 'next' : 'soon',
        chipText: done ? 'برگزار شد' : undefined,
        action: !done && mins <= 60,
      };
    });
  const settlements = (wallet?.earnings || []).slice(0, 10).map((e) => ({
    date: fmtDay(e.created_at),
    desc: `سهم مدرس · جلسه‌ی ${faNum(e.occurrence_id)}`,
    amount: Math.round(e.teacher_rial / 10),
    status: 'ثبت‌شده',
  }));
  const reviewSummary = reviewData?.summary || null;
  const reviewList = reviewData?.reviews || [];

  // Course request: server contract POST /api/teacher/course-requests
  // body { name, subject, start, duration, sessions, min_max, price_range, submit } -> { ok, status }
  const submitRequest = async (status) => {
    const name = reqForm['نام دوره'].trim();
    const subject = reqForm['درس'].trim();
    if (!name || !subject) {
      toast('نام دوره و درس را وارد کنید.', 'err');
      return;
    }
    try {
      const r = await api('/teacher/course-requests', {
        method: 'POST',
        body: {
          name,
          subject,
          start: reqForm['شروع'],
          duration: reqForm['مدت هر جلسه'],
          sessions: reqForm['تعداد جلسات'],
          min_max: reqForm['حداقل / حداکثر فراگیر'],
          price_range: reqForm['بازه‌ی قیمت پیشنهادی'],
          submit: status === 'submitted',
        },
      });
      setReqStatus(r.status === 'pending' ? 'در حال بررسی' : 'پیش‌نویس ذخیره شد');
      toast(r.status === 'pending' ? 'درخواست دوره برای بررسی ارسال شد ✓' : 'پیش‌نویس ذخیره شد ✓');
    } catch (e) {
      toast(e.message || 'خطا در ثبت درخواست', 'err');
    }
  };

  // Join: POST /api/classroom/:occurrenceId/join -> { url }
  const handleJoinClass = async () => {
    const next = todayRows.find((r) => r.action) || upcoming[0];
    if (!next) return;
    try {
      const r = await api(`/classroom/${next.id}/join`, { method: 'POST', body: {} });
      if (r.url) window.open(r.url, '_blank', 'noopener,noreferrer');
      else toast('نشانی ورود دریافت نشد.', 'err');
    } catch (e) {
      toast(e.message || 'ورود به کلاس در حال حاضر ممکن نیست.', 'err');
    }
  };
  // Session end: POST /api/classroom/:occurrenceId/end (teacher-only, after start). Records the outcome; it does not infer attendance.
  const handleEndClass = async (occurrenceId) => {
    try {
      await api(`/classroom/${occurrenceId}/end`, { method: 'POST', body: {} });
      toast('پایان جلسه ثبت شد ✓');
    } catch (e) {
      toast(e.message || 'ثبت پایان جلسه ممکن نیست.', 'err');
    }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {loadError && <p role="alert" className="t-small" style={{ color: 'var(--error)' }}>{loadError}</p>}
      {/* greeting */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 className="t-h3">{userName ? `${userName}، روز خوبی داشته باشید` : 'روز خوبی داشته باشید'}</h1>
          <p className="t-small t-muted num" style={{ marginTop: 6 }}>
            {todayRows.length > 0 ? `${faNum(todayRows.length)} جلسه امروز دارید` : 'امروز جلسه‌ای ندارید'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/teacher/files" className="btn btn-outline">
            <IconUpload size={18} /> آپلود جزوه
          </Link>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => document.getElementById('course-request')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          >
            + درخواست دوره‌ی جدید
          </button>
        </div>
      </div>

      {/* نیم‌پند */}
      {tipOpen && (
        <div className="tip-band" id="tip">
          <div className="bulb">
            <IconBulb size={28} />
          </div>
          <div style={{ flex: 1 }}>
            <span
              className="t-caption"
              style={{ color: 'var(--accent)', fontWeight: 800, display: 'block', marginBottom: 6 }}
            >
              نیم‌پند
            </span>
            <b style={{ display: 'block', fontSize: 16, lineHeight: 2 }}>
              پنج دقیقه‌ی اول را به سؤال شاگرد بدهید، نه به درس جدید.
            </b>
            <p style={{ opacity: 0.8, fontSize: 13.5, marginTop: 4, lineHeight: 2 }}>
              شاگردی که احساس کند سؤال جلسه‌ی قبلش شنیده شده، ۳ برابر بیشتر کلاس را تمدید می‌کند.
            </p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-end' }}>
            <button
              className="btn btn-sm"
              style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }}
              type="button"
              onClick={() => navigate('/blog')}
            >
              <IconBook size={16} /> بانک نکات
            </button>
            <button
              type="button"
              style={{ color: 'rgba(255,255,255,.65)', fontSize: 12 }}
              onClick={() => setTipOpen(false)}
            >
              ✕ بستن
            </button>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="p-grid-4">
        <div className="kpi">
          <span className="ic">
            <IconWallet size={22} />
          </span>
          <span className="l">موجودی قابل برداشت</span>
          <span className="v num">{wallet ? faPrice(wallet.teacherBalance) : '—'}</span>
          <span className="sub">تومان</span>
        </div>
        <div className="kpi">
          <span className="ic orange">
            <IconCalendar size={22} />
          </span>
          <span className="l">جلسات امروز</span>
          <span className="v num">{overview ? faNum(todayRows.length) : '—'}</span>
          <span className="sub">{overview ? `${faNum(upcoming.length)} جلسه‌ی پیش‌رو` : 'در حال دریافت'}</span>
        </div>
        <div className="kpi">
          <span className="ic gray">
            <IconStar size={22} />
          </span>
          <span className="l">میانگین امتیاز</span>
          <span className="v num">{reviewSummary?.average ? faNum(reviewSummary.average.toFixed(1)).replace('.', '٫') : '—'}</span>
          <span className="sub">{reviewSummary ? `از ${faNum(reviewSummary.count)} نظر منتشرشده` : 'بدون نظر منتشرشده'}</span>
        </div>
        <div className="kpi">
          <span className="ic gray">
            <IconUsers size={22} />
          </span>
          <span className="l">تسویه‌های ثبت‌شده</span>
          <span className="v num">{wallet ? faNum(wallet.earnings?.length || 0) : '—'}</span>
          <span className="sub">ردیف درآمد جلسات</span>
        </div>
      </div>
      {/* today's classes (right in RTL) + levels (left in RTL) */}
      <div className="p-grid-2" style={{ gridTemplateColumns: '1fr 380px' }}>
        {/* today */}
        <div className="p-card" id="today" style={{ gridColumn: 1, gridRow: 1 }}>
          <div className="head">
            <h3>کلاس‌های امروز</h3>
            <Link to="/teacher/calendar" className="link-more" style={{ fontSize: 13 }}>
              تقویم کاری <IconArrowLeft size={15} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {todayRows.map((c, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  padding: '13px 0',
                  borderBottom: i < todayRows.length - 1 ? '1px solid var(--border)' : 'none',
                }}
              >
                <div style={{ width: 64, textAlign: 'center' }}>
                  <b className="num" style={{ fontSize: 13.5 }}>
                    {c.time}
                  </b>
                  <div className="t-caption t-muted num">{c.end}</div>
                </div>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    flex: 'none',
                    background:
                      c.state === 'next' ? 'var(--accent)' : c.state === 'done' ? 'var(--n200)' : 'var(--primary)',
                  }}
                />
                <div style={{ flex: 1 }}>
                  <b style={{ fontSize: 13.5 }}>{c.title}</b>
                  <div className="t-caption t-muted">{c.sub}</div>
                </div>
                {c.action ? (
                  <>
                  <button className="btn btn-primary btn-sm" type="button" onClick={handleJoinClass}>
                    <IconVideo size={15} /> ورود به کلاس
                  </button>
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => handleEndClass(c.id)}>
                    پایان جلسه
                  </button>
                  </>
                ) : c.chipText ? (
                  <span className="chip">{c.chipText}</span>
                ) : (
                  <span className="t-caption t-muted">{c.note}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* account status — real teacher_accounts.status; no invented level ladder */}
        <div className="p-card" style={{ gridColumn: 2, gridRow: 1 }}>
          <div className="head">
            <h3>وضعیت پرونده</h3>
            {application?.status && <span className="chip soft-green">{application.status === 'approved' ? 'تأیید شده' : application.status}</span>}
          </div>
          {application ? (
            <div className="t-small" style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
              <span>وضعیت پروندهٔ مدرسی شما: <b>{application.status === 'approved' ? 'تأیید شده' : application.status}</b></span>
              <span className="t-caption t-muted">سطح‌بندی مدرسان هنوز در سامانه پیاده‌سازی نشده است؛ نمایش آن حذف شده است.</span>
              <Link to="/teacher/application" className="link-more" style={{ fontSize: 13 }}>مشاهده‌ی پرونده <IconArrowLeft size={15} /></Link>
            </div>
          ) : (
            <p className="t-small t-muted" style={{ marginTop: 8 }}>پرونده‌ی مدرسی برای این حساب ثبت نشده است.</p>
          )}
        </div>
      </div>

      {/* course request */}
      <div className="p-card" id="course-request">
        <div className="head">
          <div>
            <h3>درخواست برگزاری دوره‌ی گروهی</h3>
            <div className="t-caption t-muted" style={{ marginTop: 4 }}>
              بعد از تأیید مدیر آموزشی در سایت منتشر می‌شود · معمولاً ۴۸ ساعت
            </div>
          </div>
          <span className="chip soft-orange">{reqStatus}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.7fr', gap: 14 }}>
          {['درس', 'نام دوره', 'تعداد جلسات'].map((l) => (
            <label key={l} className="field">
              <span className="field-label">{l}</span>
              <input
                className="input"
                value={reqForm[l]}
                onChange={(e) => setReqForm((f) => ({ ...f, [l]: e.target.value }))}
              />
            </label>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginTop: 14 }}>
          {['حداقل / حداکثر فراگیر', 'شروع', 'مدت هر جلسه', 'بازه‌ی قیمت پیشنهادی'].map((l) => (
            <label key={l} className="field">
              <span className="field-label">{l}</span>
              <input
                className="input"
                value={reqForm[l]}
                onChange={(e) => setReqForm((f) => ({ ...f, [l]: e.target.value }))}
              />
            </label>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: 18,
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <span className="field-hint">
            <IconInfo size={14} /> قیمت نهایی را مدیر آموزشی در همین بازه تعیین می‌کند.
          </span>
          <div style={{ display: 'flex', gap: 12 }}>
            <button className="btn btn-outline" type="button" onClick={() => submitRequest('draft')}>
              ذخیره‌ی پیش‌نویس
            </button>
            <button className="btn btn-primary" type="button" onClick={() => submitRequest('submitted')}>
              ارسال برای بررسی
            </button>
          </div>
        </div>
      </div>

      {/* settlements (right in RTL) + reviews (left in RTL) */}
      <div className="p-grid-2" style={{ gridTemplateColumns: '1.5fr 1fr' }}>
        <div className="p-card" id="settlements" style={{ gridColumn: 1, gridRow: 1 }}>
          <div className="head">
            <h3>تسویه‌حساب‌ها</h3>
          </div>
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>تاریخ</th>
                  <th>شرح</th>
                  <th>مبلغ (تومان)</th>
                  <th>وضعیت</th>
                </tr>
              </thead>
              <tbody>
                {settlements.map((s) => (
                  <tr key={`${s.date}-${s.desc}`}>
                    <td className="num t-muted">{s.date}</td>
                    <td>{s.desc}</td>
                    <td className="num">
                      <b>{faPrice(s.amount)}</b>
                    </td>
                    <td>
                      <span className={`chip ${s.status === 'واریز شد' ? 'soft-green' : 'soft-orange'}`}>
                        {s.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="p-card" id="reviews" style={{ gridColumn: 2, gridRow: 1 }}>
          <div className="head">
            <h3>نظرات منتشرشده</h3>
            {reviewSummary && <span className="chip soft-green">{faNum(reviewSummary.count)} نظر</span>}
          </div>
          {!application?.teacher_id ? (
            <p className="t-small t-muted">پروفایل مدرسی شما هنوز به حساب متصل نشده است.</p>
          ) : reviewList.length === 0 ? (
            <p className="t-small t-muted">هنوز نظر منتشرشده‌ای ثبت نشده است.</p>
          ) : (
            reviewList.slice(0, 5).map((r, i) => (
              <div
                key={r.id}
                style={{ paddingTop: i ? 18 : 0, marginTop: i ? 18 : 0, borderTop: i ? '1px solid var(--border)' : 'none' }}
              >
                <div style={{ display: 'flex', gap: 2 }} role="img" aria-label={`امتیاز ${faNum(r.stars)} از ۵`}>
                  {Array.from({ length: 5 }).map((_, k) => (
                    <IconStar key={k} size={14} style={{ color: k < r.stars ? 'var(--accent)' : 'var(--n200)' }} />
                  ))}
                </div>
                <p className="t-small" style={{ marginTop: 8 }}>
                  {Array.isArray(r.positive) && r.positive.length ? r.positive.join('، ') : 'بدون متن'}
                </p>
                <div className="t-caption t-muted" style={{ marginTop: 6 }}>
                  {r.alias} · {fmtDay(r.ends_at)}
                </div>
              </div>
            ))
          )}
          <p className="t-caption t-muted" style={{ marginTop: 14 }}>
            پاسخ به نظرها: فهرست نظرهای پاسخ‌پذیر در سامانه هنوز پیاده‌سازی نشده است.
          </p>
        </div>
      </div>
    </div>
  );
}
