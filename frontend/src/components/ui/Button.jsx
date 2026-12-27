'use client';
import { Link } from '../../routing/navigation';

const VARIANT = {
  primary: 'btn btn-primary',
  outline: 'btn btn-outline',
  'outline-green': 'btn btn-outline-green',
  soft: 'btn btn-soft-green',
  ghost: 'btn btn-ghost',
  danger: 'btn btn-danger',
  orange: 'btn btn-orange',
  'outline-orange': 'btn btn-outline-orange',
};
const SIZES = { sm: 'btn-sm', md: '', lg: 'btn-lg' };

export function Button({
  variant = 'primary', size = 'md', to, href, type = 'button', loading = false,
  disabled = false, icon: Icon, iconRight = false, className = '', children, ...rest
}) {
  const cls = `${VARIANT[variant] || VARIANT.primary} ${SIZES[size] || ''} ${className}`.trim();
  const content = (
    <>
      {loading && <span className="nk-spinner" style={{ width: 16, height: 16, borderWidth: 2, marginInlineEnd: children ? 8 : 0 }} aria-hidden />}
      {!loading && Icon && !iconRight && <Icon size={18} style={children ? { marginInlineEnd: 6 } : undefined} />}
      {children}
      {!loading && Icon && iconRight && <Icon size={18} style={children ? { marginInlineStart: 6 } : undefined} />}
    </>
  );
  const isDisabled = disabled || loading;
  if (to) {
    return <Link to={to} className={cls} aria-disabled={isDisabled || undefined} {...rest}>{content}</Link>;
  }
  if (href) {
    return <a href={href} className={cls} {...rest}>{content}</a>;
  }
  return (
    <button type={type} className={cls} disabled={isDisabled} aria-busy={loading || undefined} {...rest}>
      {content}
    </button>
  );
}
