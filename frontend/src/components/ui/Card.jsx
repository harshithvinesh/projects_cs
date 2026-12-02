export default function Card({ title, action, className = '', children, as: Tag = 'section', ...props }) {
  return (
    <Tag className={`card ${className}`} aria-label={typeof title === 'string' ? title : undefined} {...props}>
      {(title || action) && (
        <header className="card__header">
          {title && <h2 className="card__title">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </Tag>
  );
}
