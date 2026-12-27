'use client';
/* Game League chrome: top bar + desktop tabs + mobile bottom nav (NGL-03). */
import { usePathname } from 'next/navigation';
import { Link, useNavigate } from '../../routing/navigation';
import { faNum } from '../../utils/fa.js';
import { Countdown } from './ui.jsx';
import {
  IconGamepad, IconHomeLobby, IconTrophy, IconTarget, IconUserLg, IconSpark, IconArrowBack, IconCoin,
} from './icons.jsx';
import { useLeague } from './useLeague.js';

const TABS = [
  { to: '/league', label: 'لابی', icon: IconHomeLobby, end: true },
  { to: '/league/games', label: 'بازی‌ها', icon: IconGamepad },
  { to: '/league/leaderboard', label: 'رتبه‌بندی', icon: IconTrophy },
  { to: '/league/missions', label: 'مأموریت‌ها', icon: IconTarget },
  { to: '/league/profile', label: 'پروفایل بازیکن', short: 'پروفایل', icon: IconUserLg },
];

export default function LeagueShell({ children }) {
  const pathname = usePathname() || '/league';
  const navigate = useNavigate();
  const { season, my, challenges, loading } = useLeague();
  const endsAt = season?.endsInMs ? Date.now() + season.endsInMs : null;
  const coins = my?.coins;
  const openMissions = (challenges || []).filter((c) => !c.done).length;

  const isActive = (to, end) => (end ? pathname === to : pathname.startsWith(to));

  return (
    <div className="lg-root" dir="rtl">
      <div className="lg-orbs" aria-hidden>
        <span className="lg-orb o1" /><span className="lg-orb o2" /><span className="lg-orb o3" />
      </div>

      <div className="lg-shell">
        <header className="lg-topbar">
          <Link to="/league" className="lg-brand">
            <span className="lg-brand-badge"><IconSpark style={{ width: 22, height: 22, color: '#fff' }} /></span>
            <span>
              <span className="lg-brand-title">لیگ نیمکت</span>
              <span className="lg-brand-sub">Nimkat Game League</span>
            </span>
          </Link>
          <span className="lg-topbar-spacer" />
          {!loading && endsAt ? (
            <span className="lg-chip live" title={`پایان فصل ${season.name}`}>
              <span className="lg-dot" />
              <Countdown until={endsAt} compact />
            </span>
          ) : null}
          {season?.myScore != null && (
            <span className="lg-chip score"><IconSpark style={{ width: 13, height: 13 }} /> {faNum(season.myScore)}</span>
          )}
          {coins != null && (
            <span className="lg-chip coins"><IconCoin style={{ width: 13, height: 13 }} /> {faNum(coins)}</span>
          )}
          <button className="lg-btn ghost sm" onClick={() => navigate('/panel')} title="بازگشت به پنل نیمکلاپ">
            <IconArrowBack style={{ width: 15, height: 15, transform: 'scaleX(-1)' }} />
            <span className="lg-hide-sm">پنل</span>
          </button>
        </header>

        <nav className="lg-tabs" aria-label="ناوبری لیگ">
          {TABS.map((t) => (
            <Link key={t.to} to={t.to} className={`lg-tab${isActive(t.to, t.end) ? ' active' : ''}`}>
              <t.icon style={{ width: 16, height: 16 }} /> {t.label}
              {t.to === '/league/missions' && openMissions > 0 && <span className="lg-tab-badge">{faNum(openMissions)}</span>}
            </Link>
          ))}
        </nav>

        <main className="lg-main" id="lg-main">{children}</main>

        <button className="lg-fab" aria-label="شروع بازی سریع" onClick={() => navigate('/league/games')}>
          <IconGamepad style={{ width: 26, height: 26 }} />
        </button>

        <nav className="lg-bottomnav" aria-label="ناوبری پایین لیگ">
          {TABS.map((t) => (
            <Link key={t.to} to={t.to} className={`lg-bnav-item${isActive(t.to, t.end) ? ' active' : ''}`}>
              <t.icon className="lg-bnav-ico" style={{ width: 21, height: 21 }} />
              <span>{t.short || t.label}</span>
            </Link>
          ))}
        </nav>
      </div>

    </div>
  );
}
