'use client';
import { useState } from 'react';

export function Tabs({ tabs, initial = 0, onChange }) {
  const [active, setActive] = useState(initial);
  return (
    <div>
      <div className="nk-tabs" role="tablist">
        {tabs.map((t, i) => (
          <button
            key={t.key || i}
            role="tab"
            aria-selected={active === i}
            onClick={() => { setActive(i); onChange?.(i, t); }}
          >
            {t.icon && <span style={{ marginInlineEnd: 6, display: 'inline-flex', verticalAlign: 'middle' }}><t.icon size={16} /></span>}
            {t.label}
          </button>
        ))}
      </div>
      <div style={{ marginTop: 16 }}>{tabs[active]?.content}</div>
    </div>
  );
}

export function Avatar({ letter, name, size = 'md', className = '' }) {
  return (
    <span
      className={`nk-avatar ${size === 'lg' ? 'lg' : ''} ${className}`}
      aria-hidden={name ? undefined : true}
      title={name}
    >
      {letter || (name ? name[0] : '؟')}
    </span>
  );
}
