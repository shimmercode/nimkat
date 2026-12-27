'use client';
export function StatCard({ label, value, meta, icon: Icon, tone = 'green', onClick }) {
  const toneClass = tone === 'accent' ? 'tone-accent' : tone === 'warn' ? 'tone-warn' : tone === 'danger' ? 'tone-danger' : '';
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      className={`nk-stat ${onClick ? 'is-hover' : ''}`}
      style={onClick ? { textAlign: 'start', width: '100%', cursor: 'pointer' } : undefined}
      onClick={onClick}
      type={onClick ? 'button' : undefined}
    >
      {Icon && <span className={`nk-stat-ico ${toneClass}`}><Icon size={20} /></span>}
      <div className="nk-stat-label">{label}</div>
      <div className="nk-stat-value nk-mono">{value}</div>
      {meta && <div className={`nk-stat-meta ${meta.tone === 'up' ? 'up' : meta.tone === 'down' ? 'down' : ''}`}>{meta.text}</div>}
    </Tag>
  );
}
