'use client';
export function Card({ as: Tag = 'div', className = '', hover = false, children, ...rest }) {
  return (
    <Tag className={`nk-card ${hover ? 'is-hover' : ''} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
export function CardHead({ title, sub, icon: Icon, actions, children }) {
  return (
    <div className="nk-card-head">
      <div>
        {title && (
          <div className="nk-card-title">
            {Icon && <span className="nk-ico"><Icon size={19} /></span>}
            <span>{title}</span>
          </div>
        )}
        {sub && <div className="nk-card-sub">{sub}</div>}
        {children}
      </div>
      {actions && <div className="nk-row">{actions}</div>}
    </div>
  );
}
export function CardBody({ className = '', tight = false, children }) {
  return <div className={`nk-card-body ${tight ? 'tight' : ''} ${className}`}>{children}</div>;
}
