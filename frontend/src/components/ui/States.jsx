import { AlertCircle, RotateCw } from 'lucide-react';
import { errorMessage } from '../../api/client';
import Button from './Button';

export function Skeleton({ width = '100%', height = 16, radius, className = '' }) {
  return (
    <span
      className={`skeleton ${className}`}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

export function PageLoader() {
  return (
    <div className="page-loader" role="status">
      <span className="visually-hidden">Loading…</span>
      <Skeleton width={180} height={20} />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="state">
      {Icon && <Icon size={22} aria-hidden="true" className="state__icon" />}
      <p className="state__title">{title}</p>
      {children && <p className="state__text">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry, compact = false }) {
  return (
    <div className={`state state--error ${compact ? 'state--compact' : ''}`} role="alert">
      <AlertCircle size={20} aria-hidden="true" className="state__icon" />
      <p className="state__text">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={RotateCw} onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
