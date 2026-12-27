'use client';
import { IconFile, IconWifi, IconRefresh } from '../icons.jsx';
import { Button } from './Button.jsx';

export function LoadingState({ label = 'در حال بارگذاری…' }) {
  return (
    <div className="nk-state" role="status" aria-live="polite">
      <span className="nk-spinner" aria-hidden />
      <p style={{ fontWeight: 800 }}>{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon = IconFile, title, desc, actions, tone = 'neutral' }) {
  return (
    <div className="nk-state">
      <span className={`nk-state-ico ${tone === 'danger' ? 'danger' : tone === 'warn' ? 'warn' : ''}`}>
        <Icon size={26} />
      </span>
      <h3>{title}</h3>
      {desc && <p>{desc}</p>}
      {actions && <div className="nk-state-actions">{actions}</div>}
    </div>
  );
}

export function ErrorState({ title = 'مشکلی پیش آمد', desc, onRetry, retryLabel = 'تلاش دوباره', icon: Icon = IconWifi }) {
  return (
    <div className="nk-state" role="alert">
      <span className="nk-state-ico danger"><Icon size={26} /></span>
      <h3>{title}</h3>
      {desc && <p>{desc}</p>}
      {onRetry && (
        <div className="nk-state-actions">
          <Button onClick={onRetry} iconRight icon={IconRefresh}>{retryLabel}</Button>
        </div>
      )}
    </div>
  );
}
