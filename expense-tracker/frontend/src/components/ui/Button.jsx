// variant: primary | secondary | ghost | danger · size: md | sm | icon
export default function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  children,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`btn btn--${variant} btn--${size} ${className}`}
      disabled={loading || props.disabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {Icon && <Icon size={size === 'sm' ? 16 : 18} aria-hidden="true" />}
      {children && <span>{loading ? 'Please wait…' : children}</span>}
    </button>
  );
}
