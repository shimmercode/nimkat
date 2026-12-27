'use client';
import { useState, useEffect, useCallback } from 'react';
import { Link } from '../../routing/navigation';
import { api } from '../../api.js';
import { toast } from '../../utils/toast.js';
import TechnicalCheck from '../../components/TechnicalCheck.jsx';
import {
  IconCrown, IconWallet, IconCheck, IconCalendar, IconLink, IconFile,
  IconVideo, IconClock, IconArrowLeft, IconChat, IconWifi, IconBook, IconInfo,
  IconDownload, IconCoins, IconBell,
} from '../../components/icons.jsx';
import { faNum, faPrice } from '../../utils/fa.js';

const fmtDay = (t) => {
  try {
    return new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', weekday: 'long', day: 'numeric', month: 'long' }).format(t);
  } catch { return ''; }
};
const fmtTime = (t) => faNum(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', hour12: false }).format(t));
const fmtRel = (t) => {
  const d = Math.floor((Date.now() - t) / 86400000);
  return d <= 0 ? 'امروز' : d === 1 ? 'دیروز' : `${faNum(d)} روز پیش`;
};
const isSameDay = (t) => new Date(t).toDateString() === new Date().toDateString();

export default function StudentHome() {
  const [overview, setOverview] = useState(null);
  const [balance, setBalance] = useState(null);
  const [clubCoins, setClubCoins] = useState(null);
  const [clubLevel, setClubLevel] = useState('');
  const [academic, setAcademic] = useState([]);
  const [charging, setCharging] = useState(false);
  const [chargeAmount, setChargeAmount] = useState('500000');
  const [showTechCheck, setShowTechCheck] = useState(false);
  const [materials, setMaterials] = useState([]);

  const loadData = useCallback(() => {
    let alive = true;
    api('/panel/overview')
      .then((d) => {
        if (!alive) return;
        setOverview(d);
        if (typeof d.wallet === 'number') setBalance(d.wallet);
        if (typeof d.club?.coins === 'number') setClubCoins(d.club.coins);
        if (d.club?.level) setClubLevel(d.club.level);
      })
      .catch(() => {});
    api('/club/academic')
      .then((d) => {
        if (alive && Array.isArray(d.reports)) setAcademic(d.reports);
      })
      .catch(() => {});
    api('/materials/mine')
      .then((m) => {
        if (alive && Array.isArray(m.materials) && m.materials.length > 0) {
          setMaterials(m.materials.slice(0, 3));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const cleanup = loadData();
    return cleanup;
  }, [loadData]);

  // Derived from the real /api/panel/overview payload (no mock fallbacks).
  const upcoming = (overview?.upcoming || []).slice(0, 4).map((u) => {
    const mins = Math.round((u.starts_at - Date.now()) / 60000);
    return {
      id: u.id,
      date: isSameDay(u.starts_at) ? 'امروز' : fmtDay(u.starts_at),
      time: `ساعت ${fmtTime(u.starts_at)}`,
      title: u.title,
      teacher: [u.teacher_name, u.platform || u.mode].filter(Boolean).join(' · '),
      bar: mins >= 0 && mins <= 60 ? 'orange' : '',
      chip: mins > 0 && mins <= 60 ? `${faNum(mins)} دقیقه‌ی دیگر` : null,
    };
  });
  const notifs = (overview?.notifications || []).slice(0, 4).map((n) => ({
    id: n.id,
    icon: IconBell,
    title: n.title,
    desc: n.body,
    time: fmtRel(n.created_at),
  }));
  const next = overview?.upcoming?.[0] || null;
  const userName = overview?.user?.name?.split(' ')[0] || '';
  const profilePercent = overview?.profileCompletion?.percent ?? null;
  const nextMins = next ? Math.round((next.starts_at - Date.now()) / 60000) : null;

  // Wallet charge: the server creates a payment intent and returns a gateway redirect.
  // The balance is NEVER increased locally; it is re-read from the server afterwards.
  const chargeWallet = async () => {
    const amount = Number(String(chargeAmount).replace(/[^\d]/g, ''));
    if (!amount || amount < 10000) {
      toast('مبلغ معتبر وارد کنید (حداقل ۱۰٬۰۰۰)', 'err');
      return;
    }
    setCharging(true);
    try {
      const r = await api('/wallet/charge', {
        method: 'POST',
        body: { amount, idempotencyKey: crypto.randomUUID() },
      });
      if (r.payment?.status === 'pending' && r.payment.redirectUrl) {
        window.location.assign(r.payment.redirectUrl);
        return;
      }
      toast('پرداخت هنوز تأیید نشده است. موجودی پس از تأیید درگاه به‌روز می‌شود.', 'err');
    } catch (e) {
      toast(e.message || 'خطا در شارژ کیف پول', 'err');
    } finally {
      setCharging(false);
    }
  };

  // Join uses the server classroom contract: POST /api/classroom/:occurrenceId/join -> { url }.
  const handleJoinClass = async () => {
    if (!next) return;
    try {
      const r = await api(`/classroom/${next.id}/join`, { method: 'POST', body: {} });
      if (r.url) window.open(r.url, '_blank', 'noopener,noreferrer');
      else toast('نشانی ورود دریافت نشد.', 'err');
    } catch (e) {
      toast(e.message || 'ورود به کلاس در حال حاضر ممکن نیست.', 'err');
    }
  };


  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <h2 className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
        داشبورد شاگرد
      </h2>
      {overview && overview.upcoming?.length === 0 && (
        <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
          جلسهٔ جاری یا آینده‌ای ندارید.
        </span>
      )}

      {/* greeting */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 className="t-h3">سلام {userName}، عصر بخیر</h1>
          <p className="t-small t-muted num" style={{ marginTop: 6 }}>
            سه‌شنبه ۸ مهر ۱۴۰۵ · امروز یک کلاس داری
          </p>
        </div>
        <Link to="/classes" className="btn btn-primary">
          + رزرو کلاس جدید
        </Link>
      </div>

      {/* profile completion */}
      <div
        style={{
          background: 'var(--accent-50)',
          borderRadius: 'var(--r-xl)',
          padding: '22px 26px',
          display: 'flex',
          alignItems: 'center',
          gap: 22,
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            width: 54,
            height: 54,
            borderRadius: 'var(--r-lg)',
            background: '#fff',
            display: 'grid',
            placeItems: 'center',
            color: 'var(--accent-800)',
            flex: 'none',
          }}
        >
          <IconCoins size={24} />
        </div>
        <div style={{ flex: 1, minWidth: 260 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <b style={{ fontSize: 15 }}>{profilePercent === null ? 'وضعیت پروفایل در حال بررسی است' : `پروفایلت ${faNum(profilePercent)}٪ کامل است`}</b>
            <span className="t-caption" style={{ color: 'var(--accent-800)', fontWeight: 700 }}>
              با تکمیلش ۱۰ سکه می‌گیری
            </span>
          </div>
          <div className="progress" style={{ marginTop: 12, background: 'rgba(255,255,255,.65)' }}>
            <i style={{ width: `${profilePercent ?? 0}%` }} />
          </div>
          <div className="t-small" style={{ color: 'var(--accent-800)', marginTop: 8 }}>
            مانده: انتخاب درس‌های مورد علاقه · شماره‌ی والدین · عکس پروفایل
          </div>
        </div>
        <Link to="/panel/profile" className="btn btn-orange">
          تکمیل پروفایل
        </Link>
      </div>

      {/* next class (right in RTL) + kpis (left in RTL) */}
      <div className="p-grid-2" style={{ gridTemplateColumns: '1fr 340px' }}>
        {/* next class — real data from /api/panel/overview */}
        <div className="next-class" style={{ gridColumn: 1, gridRow: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span className="chip" style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }}>
              <IconClock size={14} />{' '}
              {!next ? 'بدون جلسه‌ی برنامه‌ریزی‌شده' : nextMins > 0 ? `شروع تا ${faNum(nextMins)} دقیقه‌ی دیگر` : 'در جریان یا گذشته'}
            </span>
          </div>

          <div style={{ marginTop: 14 }}>
            {next ? (
              <>
                <h2 style={{ fontSize: 'var(--nk-fs-h3)', fontWeight: 900 }}>{next.title}</h2>
                <div className="t-small num" style={{ opacity: 0.85, marginTop: 6 }}>
                  {isSameDay(next.starts_at) ? 'امروز' : fmtDay(next.starts_at)} · ساعت {fmtTime(next.starts_at)} تا{' '}
                  {fmtTime(next.ends_at)} · {next.mode}
                </div>
              </>
            ) : (
              <>
                <h2 style={{ fontSize: 'var(--nk-fs-h3)', fontWeight: 900 }}>کلاس بعدی ثبت نشده است</h2>
                <div className="t-small" style={{ opacity: 0.85, marginTop: 6 }}>
                  برای رزرو کلاس، به <Link to="/classes" style={{ textDecoration: 'underline', color: '#fff' }}>صفحهٔ کلاس‌ها</Link> بروید.
                </div>
              </>
            )}
          </div>

          {next && (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', margin: '18px 0 4px' }}>
              <div className="avatar sq-52" style={{ background: '#fff', color: 'var(--primary)' }}>
                {(next.teacher_name || '؟').trim().charAt(0)}
              </div>
              <div>
                <b style={{ fontSize: 15 }}>{next.teacher_name}</b>
                <div className="t-caption" style={{ opacity: 0.75 }}>
                  {next.mode === 'in-person' || next.mode === 'حضوری' ? 'حضوری' : 'آنلاین'}
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 12, marginTop: 18, flexWrap: 'wrap' }}>
            <button
              className="btn btn-orange"
              style={{ flex: 1, minWidth: 200 }}
              type="button"
              onClick={handleJoinClass}
              disabled={!next}
            >
              <IconVideo size={19} /> ورود به کلاس
            </button>
            <button
              className="btn"
              style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }}
              type="button"
              aria-expanded={showTechCheck}
              onClick={() => setShowTechCheck((v) => !v)}
            >
              <IconWifi size={18} /> تست فنی
            </button>
            <Link
              to="/panel/chat"
              className="btn-icon-round"
              aria-label="نیم‌چت"
              style={{ background: 'rgba(255,255,255,.12)', color: '#fff', borderColor: 'rgba(255,255,255,.18)' }}
            >
              <IconChat size={18} />
            </Link>
          </div>
        </div>

        {/* 4 KPIs */}
        <div className="p-grid-22" style={{ gap: 14, gridColumn: 2, gridRow: 1 }}>
          <div className="kpi" id="wallet">
            <span className="ic">
              <IconWallet size={22} />
            </span>
            <span className="l">موجودی کیف پول</span>
            <span className="v num">{balance === null ? '—' : faPrice(balance)}</span>
            <div className="sub">
              تومان ·{' '}
              <button
                type="button"
                onClick={() => setCharging((v) => !v)}
                style={{ color: 'var(--primary)', fontWeight: 700, cursor: 'pointer' }}
              >
                افزایش موجودی
              </button>
            </div>
            {charging && (
              <div style={{ display: 'flex', gap: 6, marginTop: 6, width: '100%' }}>
                <input
                  className="input num"
                  style={{ width: 110, fontSize: 12 }}
                  value={chargeAmount}
                  onChange={(e) => setChargeAmount(e.target.value)}
                />
                <button
                  className="btn btn-primary"
                  style={{ padding: '6px 12px', fontSize: 12 }}
                  type="button"
                  onClick={chargeWallet}
                >
                  شارژ
                </button>
              </div>
            )}
          </div>
          <div className="kpi">
            <span className="ic orange">
              <IconCrown size={22} />
            </span>
            <span className="l">نیمکت کلاب</span>
            <span className="v num">{clubCoins === null ? '—' : faNum(clubCoins)}</span>
            <span className="sub">سکه{clubLevel ? ` · سطح ${clubLevel}` : ''}</span>
          </div>
          <div className="kpi">
            <span className="ic gray">
              <IconCalendar size={22} />
            </span>
            <span className="l">جلسات این ماه</span>
            <span className="v num">۹</span>
            <span className="sub">از ۱۲ جلسه‌ی رزروشده</span>
          </div>
          <div className="kpi">
            <span className="ic">
              <IconCheck size={22} />
            </span>
            <span className="l">حضور</span>
            <span className="v num">۱۰۰٪</span>
            <span className="sub">بدون غیبت در مهر</span>
          </div>
        </div>
      </div>

      {showTechCheck && <TechnicalCheck title="تست فنی میکروفون، دوربین و ارتباط با سرور نیمکت" />}

      {/* upcoming (right in RTL) + notifications (left in RTL) */}
      <div className="p-grid-2" style={{ gridTemplateColumns: '1.5fr 1fr' }}>
        <div className="p-card" id="upcoming" style={{ gridColumn: 1, gridRow: 1 }}>
          <div className="head">
            <h3>برنامه‌ی کلاس‌های پیش رو</h3>
            <Link to="/panel/calendar" className="link-more" style={{ fontSize: 13 }}>
              تقویم کامل <IconArrowLeft size={15} />
            </Link>
          </div>
          {upcoming.length === 0 && (
            <p className="t-small t-muted">جلسه‌ی برنامه‌ریزی‌شده‌ای ندارید.</p>
          )}
          {upcoming.map((u, i) => (
            <div className="up-row" key={u.id || i}>
              <div style={{ width: 120 }}>
                <b style={{ fontSize: 13 }}>{u.date}</b>
                <div className="t-caption t-muted num">{u.time}</div>
              </div>
              <span className={`bar ${u.bar}`} />
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 13.5 }}>{u.title}</b>
                <div className="t-caption t-muted">{u.teacher}</div>
              </div>
              {u.chip ? (
                <span className="chip soft-orange">{u.chip}</span>
              ) : (
                <Link to="/panel/calendar" className="t-caption t-muted" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                  جزئیات <IconArrowLeft size={13} />
                </Link>
              )}
            </div>
          ))}
        </div>

        <div className="p-card" style={{ gridColumn: 2, gridRow: 1 }}>
          <div className="head">
            <h3>اعلان‌ها</h3>
            <Link to="/panel/notifications" className="link-more" style={{ fontSize: 13 }}>
              همه
            </Link>
          </div>
          {notifs.length === 0 && <p className="t-small t-muted">اعلان جدیدی ندارید.</p>}
          {notifs.map((n, i) => (
            <div className="notif-row" key={n.id || i}>
              <span className="ic">
                <n.icon size={18} />
              </span>
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 13.5 }}>{n.title}</b>
                <div className="t-caption t-muted">{n.desc}</div>
              </div>
              <div style={{ textAlign: 'left' }}>
                <div className="t-caption t-muted">{n.time}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* report — real academic reports from /api/club/academic */}
      <div className="p-card" id="report">
        <div className="head">
          <div>
            <h3>گزارش تحصیلی</h3>
            <div className="t-caption t-muted" style={{ marginTop: 4 }}>
              میانگین نمره‌ی آزمون‌ها از ۲۰
            </div>
          </div>
          <Link to="/panel/reports" className="link-more" style={{ fontSize: 13 }}>
            همه‌ی گزارش‌ها <IconArrowLeft size={15} />
          </Link>
        </div>
        {academic.filter((r) => typeof r.average === 'number').length === 0 ? (
          <p className="t-small t-muted" style={{ marginTop: 16 }}>هنوز گزارش تحصیلی ثبت نشده است.</p>
        ) : (
          <div className="chart">
            {academic
              .filter((r) => typeof r.average === 'number')
              .slice(0, 8)
              .reverse()
              .map((r, i) => (
                <div className="col" key={i}>
                  <span className="vl num">{faNum(r.average.toFixed(1)).replace('.', '٫')}</span>
                  <div className="bar on" style={{ height: `${Math.min(100, (r.average / 20) * 100)}%` }} />
                  <span className="lb">{fmtDay(r.created_at)}</span>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* files */}
      <div className="p-card" id="files">
        <div className="head">
          <h3>فایل‌ها و منابع اخیر</h3>
          <Link to="/panel/files" className="link-more" style={{ fontSize: 13 }}>
            همه‌ی فایل‌ها <IconArrowLeft size={15} />
          </Link>
        </div>
        {materials.length === 0 && <p className="t-small t-muted">هنوز فایلی برای شما منتشر نشده است.</p>}
        <div className="panel-files-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
          {(materials.length > 0
            ? materials.map((m) => ({
                id: m.id,
                title: m.name,
                meta: `${m.title || 'فیزیک'} · ${faNum(Math.ceil((m.size || 1024) / 1024))} کیلوبایت`,
                type: m.mime === 'application/pdf' ? 'PDF' : 'فایل',
                tone: 'soft-error',
                realId: m.id,
              }))
            : []
          ).map((f) => (
            <div
              key={f.id || f.title}
              className="card-soft"
              style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 16 }}
            >
              <span className={`chip ${f.tone}`}>{f.type}</span>
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 13.5 }}>{f.title}</b>
                <div className="t-caption t-muted">{f.meta}</div>
              </div>
              <Link
                to="/panel/files"
                className="btn-icon-round"
                aria-label={`دانلود ${f.title}`}
              >
                <IconDownload size={17} />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
