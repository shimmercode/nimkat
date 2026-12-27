'use client';
export function Badge({ tone = 'neutral', dot = false, children, className = '' }) {
  return (
    <span className={`nk-badge ${tone} ${className}`}>
      {dot && <span className="nk-dot" />}
      {children}
    </span>
  );
}
