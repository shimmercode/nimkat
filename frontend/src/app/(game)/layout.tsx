import type { Metadata } from 'next';
import PageAccess from '../../components/PageAccess.jsx';
import LeagueShell from '../../views/league/LeagueShell.jsx';
import '../../styles/league.css';

export const metadata: Metadata = {
  title: 'لیگ بازی نیمکت | Nimkat Game League',
  robots: { index: false, follow: false },
};

export default function GameLayout({ children }: { children: React.ReactNode }) {
  return (
    <PageAccess role="student">
      <LeagueShell>{children}</LeagueShell>
    </PageAccess>
  );
}
