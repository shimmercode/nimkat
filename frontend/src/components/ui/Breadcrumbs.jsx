'use client';
import { Link } from '../../routing/navigation';
import { IconChevronLeft } from '../icons.jsx';

export function Breadcrumbs({ items }) {
  if (!items || items.length === 0) return null;
  return (
    <nav className="nk-crumbs" aria-label="مسیر راهنما">
      {items.map((it, i) => {
        const last = i === items.length - 1;
        return (
          <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {it.to && !last ? (
              <Link to={it.to}>{it.label}</Link>
            ) : (
              <span className={last ? 'nk-cur' : undefined} aria-current={last ? 'page' : undefined}>{it.label}</span>
            )}
            {!last && <IconChevronLeft size={14} className="nk-sep" />}
          </span>
        );
      })}
    </nav>
  );
}
