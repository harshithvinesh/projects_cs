import { AlertCircle, RotateCw } from 'lucide-react';
import { errorMessage } from '../../api/client';
import Button from './Button';
import LogoLoader from '../LogoLoader';

export function Skeleton({ width = '100%', height = 16, radius, className = '' }) {
  return (
    <span
      className={`skeleton ${className}`}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

// Shown while the app checks who is logged in (every full page load): the KYM drop, looping.
export function PageLoader() {
  return <LogoLoader loop label="Loading Know Your Money" />;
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
      {/* A server error carries an ID the owner can find in the logs. */}
      {error?.response?.data?.error?.requestId && (
        <p className="state__ref">Reference: {String(error.response.data.error.requestId).slice(0, 8)}</p>
      )}
      {onRetry && (
        <Button variant="secondary" size="sm" icon={RotateCw} onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
