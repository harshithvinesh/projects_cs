// title can be text or JSX ("Earned vs <em>spent</em>"); icon shows in a round badge before it.
export default function Card({ title, icon: Icon, action, label, className = '', children, as: Tag = 'section', ...props }) {
  return (
    <Tag className={`card ${className}`} aria-label={label || (typeof title === 'string' ? title : undefined)} {...props}>
      {(title || action) && (
        <header className="card__header">
          {Icon && (
            <span className="badge-icon" aria-hidden="true">
              <Icon size={16} />
            </span>
          )}
          {title && <h2 className="card__title">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </Tag>
  );
}
