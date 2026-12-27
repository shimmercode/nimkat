'use client';
import { useEffect, useRef } from 'react';
import { IconX } from '../icons.jsx';

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // move focus into the dialog
    const t = setTimeout(() => ref.current?.querySelector('button, [href], input, select, textarea, [tabindex]')?.focus(), 10);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; clearTimeout(t); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="nk-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className="nk-modal" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="nk-modal-head">
          <h2>{title}</h2>
          <button type="button" className="nk-modal-close" aria-label="بستن" onClick={onClose}><IconX size={18} /></button>
        </div>
        <div>{children}</div>
        {footer && <div className="nk-between" style={{ marginTop: 18 }}>{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, children, footer }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => ref.current?.querySelector('button, [href], input, select, textarea, [tabindex]')?.focus(), 10);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; clearTimeout(t); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="nk-drawer-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className="nk-drawer" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="nk-drawer-head">
          <h2>{title}</h2>
          <button type="button" className="nk-modal-close" aria-label="بستن" onClick={onClose}><IconX size={18} /></button>
        </div>
        <div style={{ flex: 1 }}>{children}</div>
        {footer && <div className="nk-row" style={{ marginTop: 16, justifyContent: 'flex-end' }}>{footer}</div>}
      </div>
    </div>
  );
}
