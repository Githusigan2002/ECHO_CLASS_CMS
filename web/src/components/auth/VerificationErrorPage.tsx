import { House, RefreshCw, Unplug } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';

export function VerificationErrorPage({ unavailable, message, retrying, onRetry }: {
  unavailable: boolean;
  message: string;
  retrying: boolean;
  onRetry: () => void;
}) {
  return <AuthLayout>
    <div className="access-verification-error">
      <span className="access-verification-icon"><Unplug size={26} aria-hidden="true" /></span>
      <header className="access-heading" role="alert">
        <h1>{unavailable ? 'Service temporarily unavailable' : 'Account verification failed'}</h1>
        <p>Your account could not be verified. {unavailable
          ? 'We couldn’t connect to the ECHO CLASS server. Try again in a moment.'
          : message}</p>
      </header>
      <div className="access-verification-actions">
        <button className="access-primary" type="button" disabled={retrying} onClick={onRetry}>
          <RefreshCw size={16} className={retrying ? 'access-spinner' : undefined} aria-hidden="true" />
          Retry
        </button>
        <Link className="access-secondary" to="/"><House size={16} aria-hidden="true" />Back to home</Link>
      </div>
      {retrying && <p className="access-retry-status" role="status">Checking your account…</p>}
    </div>
  </AuthLayout>;
}
