'use client';
/* Game hall (NGL-03): all ten real games with filters + personal bests. */
import { useMemo, useState } from 'react';
import { Link } from '../../routing/navigation';
import { faNum } from '../../utils/fa.js';
import { useLeague, useHistory } from './useLeague.js';
import { GameIcon, DiffDots, Skeleton, ErrorBox, EmptyState, gameLabel, gameGradient } from './ui.jsx';
import { IconBolt, IconGamepad } from './icons.jsx';

const CATEGORIES = [
  { id: 'all', label: 'همه' },
  { id: 'skill', label: 'مهارت و تیزبینی', games: ['memory', 'pattern', 'reaction'] },
  { id: 'speed', label: 'سرعت', games: ['reaction', 'math'] },
  { id: 'brain', label: 'منطق و فکر', games: ['logic', 'puzzle', 'maze'] },
  { id: 'word', label: 'زبان و کلمه', games: ['word'] },
  { id: 'clash', label: 'رقابتی', games: ['duel', 'adventure'] },
];

export default function GameHall() {
  const { games, loading, error, reload } = useLeague();
  const { history } = useHistory();
  const [cat, setCat] = useState('all');

  const bests = useMemo(() => {
    const m = {};
    for (const h of history || []) m[h.game_id] = Math.max(m[h.game_id] || 0, h.score || 0);
    for (const g of games || []) if (g.best) m[g.id] = Math.max(m[g.id] || 0, g.best);
    return m;
  }, [history, games]);

  const visible = useMemo(() => {
    const list = games || [];
    const def = CATEGORIES.find((c) => c.id === cat);
    if (!def?.games) return list;
    return list.filter((g) => def.games.includes(g.id));
  }, [games, cat]);

  if (error) return <ErrorBox error={error} retry={reload} />;

  return (
    <div>
      <header className="lg-rise">
        <h1 className="lg-h1">سالن بازی</h1>
        <p className="lg-sub">ده بازی واقعی با مکانیک مستقل — قوانین هر بازی در صفحهٔ خودش است.</p>
      </header>

      <div className="lg-diffpick" style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }} role="tablist" aria-label="دسته‌بندی بازی‌ها">
        {CATEGORIES.map((c) => (
          <button key={c.id} role="tab" aria-selected={cat === c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>
            {c.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="lg-grid" style={{ marginTop: 16 }}>
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} h={176} d={i * 0.06} />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="lg-panel" style={{ marginTop: 16 }}>
          <EmptyState icon={<IconGamepad style={{ width: 40, height: 40 }} />} title="بازی‌ای در این دسته نیست" hint="دستهٔ دیگری را امتحان کن." />
        </div>
      ) : (
        <div className="lg-grid" style={{ marginTop: 16 }}>
          {visible.map((g, i) => {
            const best = bests[g.id] || 0;
            const played = (history || []).filter((h) => h.game_id === g.id).length;
            return (
              <Link
                key={g.id}
                to={`/league/games/${g.id}`}
                className={`lg-gcard${g.enabled ? '' : ' off'}`}
                style={{ ...gameGradient(g.id), '--d': `${(i % 9) * 0.05}s` }}
                aria-disabled={!g.enabled}
              >
                <div className="lg-gcard-top">
                  <GameIcon id={g.id} />
                  <span className="lg-gcard-points"><IconBolt style={{ width: 11, height: 11, verticalAlign: -1.5 }} /> {faNum(g.basePoints)}</span>
                </div>
                <h3>{g.name}</h3>
                <p>{g.tagline}</p>
                <div className="lg-gcard-foot">
                  <span className="lg-tag">{gameLabel(g.id)}</span>
                  <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                    {played > 0 && <span className="lg-best">{faNum(played)} بازی</span>}
                    {best > 0 && <span className="lg-best">رکورد {faNum(best)}</span>}
                    <DiffDots level={g.difficulties?.length || 1} />
                  </span>
                </div>
                {!g.enabled && <span className="lg-tag" style={{ position: 'absolute', top: 12, left: 12, background: 'rgba(0,0,0,.6)', color: '#cbd5e1', border: 'none' }}>غیرفعال</span>}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
