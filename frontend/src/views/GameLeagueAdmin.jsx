'use client';
/* NGL-05 — Game League admin console: versioned config, live stats,
   seasons/standings, awards ledger and fraud flags. Real endpoints only:
   GET /admin/games · PUT /admin/games/config · /seasons · /awards · /suspects */
import { useEffect, useState } from 'react';
import PageAccess from '../components/PageAccess.jsx';
import { api } from '../api.js';
import { faNum, faPrice } from '../utils/fa.js';
import { gameLabel } from './league/ui.jsx';

const TABS = [
  ['dashboard', 'پیشخوان'],
  ['config', 'تنظیمات و قواعد'],
  ['seasons', 'فصل‌ها و جدول'],
  ['awards', 'دفتر جوایز'],
  ['flags', 'پرچم‌های تقلب'],
];

const GAME_IDS = ['math', 'memory', 'reaction', 'puzzle', 'word', 'logic', 'maze', 'pattern', 'adventure', 'duel'];
const GOALS = [['plays', 'تعداد بازی'], ['wins', 'تعداد برد'], ['distinct', 'بازی متفاوت'], ['record', 'شکستن رکورد']];
const KINDS = [['daily', 'روزانه'], ['weekly', 'هفتگی']];
const LABELS = {
  enabled: 'فعال', basePoints: 'امتیاز پایه', coins: 'سکهٔ هر برد', dailyPointsCap: 'سقف امتیاز روزانه',
  maxActiveSessions: 'حداکثر نشست هم‌زمان', maxStartsPerHour: 'حداکثر شروع در ساعت',
  entryCoins: 'هزینهٔ ورود (سکه)', id: 'شناسه', name: 'نام سطح', minScore: 'حد امتیاز',
  rank: 'رتبه', walletToman: 'کیف پول (تومان)', title: 'عنوان', goal: 'شرط', target: 'حدنصاب',
  points: 'امتیاز', period: 'دوره',
};

function Num({ label, value, onChange, min = 0, max = 1000000, step }) {
  return (
    <label>{label}
      <input className="input" type="number" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
function Check({ label, value, onChange }) {
  return (
    <label className="lc-consent"><input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />{label}</label>
  );
}

function Admin() {
  const [state, setState] = useState(null);       // {config, stats}
  const [draft, setDraft] = useState(null);
  const [tab, setTab] = useState('dashboard');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [seasons, setSeasons] = useState(null);
  const [awards, setAwards] = useState(null);
  const [flags, setFlags] = useState(null);

  const load = async () => {
    const r = await api('/admin/games');
    setState(r);
    setDraft(structuredClone(r.config));
    setDirty(false);
  };
  useEffect(() => { load().catch((e) => setError(e.message)); }, []);

  const loadTab = async (t) => {
    try {
      if (t === 'seasons' && !seasons) setSeasons((await api('/admin/games/seasons')).seasons);
      if (t === 'awards' && !awards) setAwards((await api('/admin/games/awards')).awards);
      if (t === 'flags' && !flags) setFlags((await api('/admin/games/suspects')).flags);
    } catch (e) { setError(e.message); }
  };
  useEffect(() => { loadTab(tab); }, [tab]); // eslint-disable-line

  const change = (fn) => { setDraft((d) => { const n = structuredClone(d); fn(n); return n; }); setDirty(true); };
  const set = (key, value) => change((c) => { c[key] = value; });

  const save = async (ev) => {
    ev.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      await api('/admin/games/config', { method: 'PUT', body: { version: draft.version, config: draft } });
      await load();
      setNotice('تنظیمات لیگ بازی ذخیره شد؛ نسخهٔ جدید بلافاصله برای شروع‌های تازه اعمال می‌شود.');
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  if (!state) return <main className="container loyalty-club lc-admin section-tight"><p role="status">{error || 'در حال دریافت…'}</p></main>;
  const { config: cfg, stats } = state;
  const d = draft;

  return (
    <main className="container loyalty-club lc-admin section-tight">
      <header className="lc-admin-heading">
        <div>
          <span className="lc-eyebrow">عملیات لیگ بازی نیمکت</span>
          <h1 className="t-h2">مدیریت لیگ بازی</h1>
          <p>تنظیمات نسخه‌دار، آمار واقعی نشست‌ها، دفتر جوایز و پرچم‌های تقلب — همه به endpointهای زنده وصل است.</p>
        </div>
        <a className="btn btn-outline" href="/league">مشاهده لیگ</a>
      </header>

      {error && <p role="alert" className="lc-alert">{error}</p>}
      {notice && <p role="status" className="lc-notice">{notice}</p>}

      <nav className="lc-tabs" aria-label="مدیریت لیگ بازی">
        {TABS.map(([k, t]) => (
          <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{t}</button>
        ))}
      </nav>

      {/* ═══ dashboard ═══ */}
      {tab === 'dashboard' && <>
        <div className="lc-kpis">
          {[
            ['نشست‌های ثبت‌شده', stats.sessionsTotal],
            ['بازی امروز', stats.sessionsToday],
            ['بازیکنان', stats.players],
            ['دوئل فعال / کل', `${faNum(stats.duels.active)} / ${faNum(stats.duels.total)}`],
            ['امتیاز توزیع‌شده', stats.awards.points],
            ['سکهٔ توزیع‌شده', stats.awards.coins],
            ['پرچم تقلب', stats.flags],
            ['سقف امتیاز روزانه', cfg.dailyPointsCap],
          ].map(([t, n]) => (
            <div className="lc-kpi" key={t}><strong>{typeof n === 'number' ? faNum(n) : n}</strong><span>{t}</span></div>
          ))}
        </div>
        <section className="lc-card">
          <h2>عملکرد بازی‌ها</h2>
          <div className="table-scroll">
            <table className="lc-table">
              <thead><tr><th>بازی</th><th>اجرا</th><th>برد</th><th>نرخ برد</th><th>وضعیت</th></tr></thead>
              <tbody>
                {stats.byGame.map((g) => (
                  <tr key={g.gameId}>
                    <td>{g.name}</td>
                    <td>{faNum(g.plays)}</td>
                    <td>{faNum(g.wins)}</td>
                    <td>{faNum(g.plays ? Math.round((100 * g.wins) / g.plays) : 0)}٪</td>
                    <td>{cfg.games?.[g.gameId]?.enabled === false ? 'غیرفعال' : 'فعال'}</td>
                  </tr>
                ))}
                {!stats.byGame.length && <tr><td colSpan={5} className="lc-empty">هنوز بازی‌ای ثبت نشده است.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="lc-empty">امتیازها از بازی واقعی می‌آیند؛ سقف روزانه از مزرعهٔ امتیاز جلوگیری می‌کند.</p>
        </section>
      </>}

      {/* ═══ config ═══ */}
      {tab === 'config' && d && (
        <form onSubmit={save}>
          <section className="lc-card">
            <div className="lc-between"><h2>کل لیگ</h2><span>نسخه {faNum(d.version)}{dirty ? ' · ذخیره‌نشده' : ''}</span></div>
            <div className="lc-form">
              <Check label="لیگ بازی فعال باشد" value={d.enabled} onChange={(v) => set('enabled', v)} />
              <Num label={LABELS.dailyPointsCap} value={d.dailyPointsCap} min={0} max={100000} onChange={(v) => set('dailyPointsCap', v)} />
              <Check label="هزینهٔ ورود فعال شود" value={d.entryFee.enabled}
                onChange={(v) => change((c) => { c.entryFee.enabled = v; })} />
              <Num label={LABELS.entryCoins} value={d.entryFee.coins} min={1} max={1000000}
                onChange={(v) => change((c) => { c.entryFee.coins = v; })} />
              <Num label={LABELS.maxActiveSessions} value={d.fraud.maxActiveSessions} min={1} max={5}
                onChange={(v) => change((c) => { c.fraud.maxActiveSessions = v; })} />
              <Num label={LABELS.maxStartsPerHour} value={d.fraud.maxStartsPerHour} min={1} max={600}
                onChange={(v) => change((c) => { c.fraud.maxStartsPerHour = v; })} />
            </div>
          </section>

          <section className="lc-card">
            <h2>بازی‌ها</h2>
            <div className="table-scroll">
              <table className="lc-table">
                <thead><tr><th>بازی</th><th>{LABELS.enabled}</th><th>{LABELS.basePoints}</th><th>{LABELS.coins}</th></tr></thead>
                <tbody>
                  {GAME_IDS.map((id) => {
                    const g = d.games[id];
                    if (!g) return null;
                    return (
                      <tr key={id}>
                        <td>{gameLabel(id)}</td>
                        <td><input type="checkbox" checked={g.enabled} aria-label={`${gameLabel(id)} فعال`}
                          onChange={(e) => change((c) => { c.games[id].enabled = e.target.checked; })} /></td>
                        <td><input className="input" type="number" min={0} max={100000} value={g.basePoints} aria-label={`${gameLabel(id)} امتیاز پایه`}
                          onChange={(e) => change((c) => { c.games[id].basePoints = Number(e.target.value); })} /></td>
                        <td><input className="input" type="number" min={0} max={100000} value={g.coins} aria-label={`${gameLabel(id)} سکه`}
                          onChange={(e) => change((c) => { c.games[id].coins = Number(e.target.value); })} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="lc-card">
            <h2>سطوح لیگ</h2>
            <p>آستانه‌ها باید صعودی باشند؛ حداقل دو سطح لازم است.</p>
            <div className="lc-admin-rows">
              {d.season.tiers.map((t, i) => (
                <div className="lc-admin-row" key={i}>
                  <div className="lc-form" style={{ margin: 0 }}>
                    <label>{LABELS.name}<input className="input" value={t.name}
                      onChange={(e) => change((c) => { c.season.tiers[i].name = e.target.value; })} /></label>
                    <Num label={LABELS.minScore} value={t.minScore} min={0} max={10000000}
                      onChange={(v) => change((c) => { c.season.tiers[i].minScore = v; })} />
                  </div>
                  <button type="button" className="btn btn-outline" disabled={d.season.tiers.length <= 2}
                    onClick={() => change((c) => { c.season.tiers.splice(i, 1); })}>حذف</button>
                </div>
              ))}
            </div>
            <button type="button" className="btn btn-outline"
              onClick={() => change((c) => {
                const last = c.season.tiers[c.season.tiers.length - 1];
                c.season.tiers.push({ id: `tier-${c.season.tiers.length + 1}`, name: 'سطح تازه', minScore: (last?.minScore || 0) + 500 });
              })}>افزودن سطح</button>
          </section>

          <section className="lc-card">
            <h2>پاداش پایان فصل</h2>
            <div className="lc-admin-rows">
              {d.season.rewards.map((r, i) => (
                <div className="lc-admin-row" key={i}>
                  <div className="lc-form" style={{ margin: 0 }}>
                    <Num label={LABELS.rank} value={r.rank} min={1} max={100}
                      onChange={(v) => change((c) => { c.season.rewards[i].rank = v; })} />
                    <Num label={LABELS.coins} value={r.coins} min={0} max={1000000}
                      onChange={(v) => change((c) => { c.season.rewards[i].coins = v; })} />
                    <Num label={LABELS.walletToman} value={r.walletToman} min={0} max={100000000}
                      onChange={(v) => change((c) => { c.season.rewards[i].walletToman = v; })} />
                  </div>
                  <button type="button" className="btn btn-outline" disabled={d.season.rewards.length <= 1}
                    onClick={() => change((c) => { c.season.rewards.splice(i, 1); })}>حذف</button>
                </div>
              ))}
            </div>
            <button type="button" className="btn btn-outline"
              onClick={() => change((c) => { c.season.rewards.push({ rank: c.season.rewards.length + 1, coins: 50, walletToman: 0 }); })}>
              افزودن رتبه
            </button>
          </section>

          <section className="lc-card">
            <h2>چالش‌ها</h2>
            <div className="lc-admin-rows">
              {d.challenges.map((ch, i) => (
                <details className="lc-admin-row" key={ch.id}>
                  <summary>{ch.title} <span>{ch.id}</span></summary>
                  <div className="lc-form">
                    <label>{LABELS.title}<input className="input" value={ch.title}
                      onChange={(e) => change((c) => { c.challenges[i].title = e.target.value; })} /></label>
                    <label>دوره
                      <select className="input" value={ch.kind}
                        onChange={(e) => change((c) => { c.challenges[i].kind = e.target.value; })}>
                        {KINDS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                      </select>
                    </label>
                    <label>{LABELS.goal}
                      <select className="input" value={ch.goal}
                        onChange={(e) => change((c) => { c.challenges[i].goal = e.target.value; })}>
                        {GOALS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                      </select>
                    </label>
                    <Num label={LABELS.target} value={ch.target} min={1} max={10000}
                      onChange={(v) => change((c) => { c.challenges[i].target = v; })} />
                    <Num label={LABELS.points} value={ch.points} min={0} max={100000}
                      onChange={(v) => change((c) => { c.challenges[i].points = v; })} />
                    <Num label={LABELS.coins} value={ch.coins} min={0} max={100000}
                      onChange={(v) => change((c) => { c.challenges[i].coins = v; })} />
                    <Check label={LABELS.enabled} value={ch.enabled}
                      onChange={(v) => change((c) => { c.challenges[i].enabled = v; })} />
                  </div>
                  <button type="button" className="btn btn-outline"
                    onClick={() => change((c) => { c.challenges.splice(i, 1); })}>حذف چالش</button>
                </details>
              ))}
            </div>
            <button type="button" className="btn btn-outline"
              onClick={() => change((c) => {
                c.challenges.push({
                  id: `custom-${Date.now()}`, kind: 'daily', title: 'چالش تازه', goal: 'plays',
                  target: 3, points: 30, coins: 5, enabled: false,
                });
              })}>افزودن چالش</button>
          </section>

          <div className="lc-save-bar">
            <button className="btn btn-primary" disabled={busy || !dirty}>ذخیره تنظیمات لیگ</button>
            <button className="btn btn-outline" type="button" disabled={busy}
              onClick={() => { if (!dirty || window.confirm('ویرایش‌ها کنار گذاشته شود؟')) load().catch((e) => setError(e.message)); }}>
              بازخوانی
            </button>
          </div>
        </form>
      )}

      {/* ═══ seasons ═══ */}
      {tab === 'seasons' && (
        <section className="lc-card">
          <h2>فصل‌ها و جدول برندگان</h2>
          {!seasons && <p role="status">در حال دریافت…</p>}
          {seasons?.map((s) => (
            <details className="lc-admin-row" key={s.key} open={s.closed_at == null}>
              <summary>
                {s.name} <span>{s.key} · {s.closed_at ? `بسته ${new Date(s.closed_at).toLocaleDateString('fa-IR')}` : 'باز'}</span>
              </summary>
              <div className="table-scroll">
                <table className="lc-table">
                  <thead><tr><th>رتبه</th><th>بازیکن (مستعار)</th><th>امتیاز</th><th>بازی</th></tr></thead>
                  <tbody>
                    {s.standings.map((r) => (
                      <tr key={r.uid}><td>{faNum(r.rank)}</td><td>{r.alias}</td><td>{faNum(r.points)}</td><td>{faNum(r.plays)}</td></tr>
                    ))}
                    {!s.standings.length && <tr><td colSpan={4} className="lc-empty">امتیازی ثبت نشده است.</td></tr>}
                  </tbody>
                </table>
              </div>
            </details>
          ))}
          {seasons?.length === 0 && <p className="lc-empty">هنوز فصلی ساخته نشده است؛ با اولین جایزه ساخته می‌شود.</p>}
        </section>
      )}

      {/* ═══ awards ═══ */}
      {tab === 'awards' && (
        <section className="lc-card">
          <h2>دفتر جوایز (append-only)</h2>
          <div className="table-scroll">
            <table className="lc-table">
              <thead><tr><th>بازیکن</th><th>موبایل</th><th>منبع</th><th>امتیاز</th><th>سکه</th><th>تاریخ</th></tr></thead>
              <tbody>
                {awards?.map((a) => (
                  <tr key={a.id}>
                    <td>{a.name || '—'}</td>
                    <td dir="ltr">{a.mobile || '—'}</td>
                    <td dir="ltr" style={{ fontSize: 12 }}>{a.session_id}</td>
                    <td>{faNum(a.points)}</td>
                    <td>{faNum(a.coins)}</td>
                    <td>{new Date(a.created_at).toLocaleString('fa-IR')}</td>
                  </tr>
                ))}
                {awards?.length === 0 && <tr><td colSpan={6} className="lc-empty">هنوز جایزه‌ای صادر نشده است.</td></tr>}
                {!awards && <tr><td colSpan={6}>در حال دریافت…</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ═══ flags ═══ */}
      {tab === 'flags' && (
        <section className="lc-card">
          <h2>پرچم‌های تقلب و محدودیت</h2>
          <div className="table-scroll">
            <table className="lc-table">
              <thead><tr><th>کاربر</th><th>نوع</th><th>نشست</th><th>جزئیات</th><th>زمان</th></tr></thead>
              <tbody>
                {flags?.map((f) => (
                  <tr key={f.id}>
                    <td>{f.name || '—'} <small dir="ltr">{f.mobile || ''}</small></td>
                    <td>{f.kind}</td>
                    <td dir="ltr" style={{ fontSize: 12 }}>{f.session_id || '—'}</td>
                    <td style={{ whiteSpace: 'normal' }}>{f.detail}</td>
                    <td>{new Date(f.created_at).toLocaleString('fa-IR')}</td>
                  </tr>
                ))}
                {flags?.length === 0 && <tr><td colSpan={5} className="lc-empty">پرچمی ثبت نشده — همه‌چیز تمیز است.</td></tr>}
                {!flags && <tr><td colSpan={5}>در حال دریافت…</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}

export default function GameLeagueAdmin() {
  return <PageAccess role="admin"><Admin /></PageAccess>;
}
