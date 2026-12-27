'use client';
import { Children, cloneElement, isValidElement, useId } from 'react';

// Field links its label, hint and error to the single form control it wraps:
// - label[for] -> control id (generated when not supplied)
// - aria-describedby -> hint or error message id
// - aria-invalid="true" when an error is present
// - aria-required when required
export function Field({ label, required, hint, error, htmlFor, children, className = '' }) {
  const autoId = useId();
  const controlId = htmlFor || `nk-${autoId}`;
  const msgId = `${controlId}-msg`;
  const message = error || hint;

  // Enhance only a single control element; anything else is rendered unchanged.
  const kids = Children.toArray(children);
  const control = kids.length === 1 && isValidElement(kids[0]) ? kids[0] : null;
  const enhanced = control
    ? cloneElement(control, {
        id: control.props.id || controlId,
        'aria-describedby': [control.props['aria-describedby'], message ? msgId : null].filter(Boolean).join(' ') || undefined,
        'aria-invalid': error ? true : control.props['aria-invalid'],
        'aria-required': required || control.props['aria-required'] || undefined,
      })
    : children;

  return (
    <div className={`nk-field ${className}`}>
      {label && (
        <label htmlFor={controlId}>
          {label}
          {required && <span className="nk-req" aria-hidden>*</span>}
          {required && <span className="nk-sr-only"> (الزامی)</span>}
        </label>
      )}
      {enhanced}
      {error ? (
        <span id={msgId} className="nk-err" role="alert">{error}</span>
      ) : hint ? (
        <span id={msgId} className="nk-hint">{hint}</span>
      ) : null}
    </div>
  );
}

export function Input(props) {
  const { invalid, className = '', ...rest } = props;
  return <input className={`nk-input ${className}`} aria-invalid={invalid || undefined} {...rest} />;
}

export function Textarea(props) {
  const { invalid, className = '', ...rest } = props;
  return <textarea className={`nk-textarea ${className}`} aria-invalid={invalid || undefined} {...rest} />;
}

export function Select(props) {
  const { invalid, className = '', children, ...rest } = props;
  return (
    <div className="select-wrap" style={{ position: 'relative' }}>
      <select className={`nk-select ${className}`} aria-invalid={invalid || undefined} {...rest}>
        {children}
      </select>
    </div>
  );
}
