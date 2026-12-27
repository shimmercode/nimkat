'use client';
export function PageHeader({ eyebrow, title, desc, actions, children }) {
  return (
    <header className="nk-page-head">
      {(eyebrow || title) && (
        <div>
          {eyebrow && <div className="nk-page-eyebrow">{eyebrow}</div>}
          {title && <h1>{title}</h1>}
          {desc && <p className="nk-page-desc">{desc}</p>}
        </div>
      )}
      {actions && <div className="nk-page-actions">{actions}</div>}
      {children}
    </header>
  );
}
