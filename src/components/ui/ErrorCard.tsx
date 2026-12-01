import { apiErrorMessage } from '../../utils/apiError';

interface ErrorCardProps {
  /** Noun describing what failed to load, e.g. "shops", "owners", "pricing". Used in the default message. */
  resource: string;
  /** The RTK Query error object (or anything with an optional numeric .status), if you have one. */
  error?: unknown;
  /** Called to retry. Typically the query's `refetch`. */
  onRetry: () => void;
  /** True while the retry fetch is in flight (e.g. the query's `isFetching`). Disables the button. */
  retrying?: boolean;
  className?: string;
}

/**
 * Shared "failed to load" card: message, optional server-provided detail, and a "Try again" button
 * that calls the query's refetch. role="alert" so screen readers announce it. A 403 always reads
 * "You do not have access" regardless of `resource`, matching every other permission-denied message
 * in this app. Does not navigate anywhere and does not assume it owns the whole page — safe to render
 * inside a side-panel section without closing the panel.
 */
export function ErrorCard({ resource, error, onRetry, retrying, className }: ErrorCardProps) {
  const status = (error as { status?: unknown } | null | undefined)?.status;
  const isForbidden = status === 403;
  const message = isForbidden ? 'You do not have access.' : `Failed to load ${resource}. Please try again.`;
  const detail = isForbidden ? undefined : apiErrorMessage(error, '');
  return (
    <div
      role="alert"
      className={`glass-card rounded-2xl border border-line bg-white p-12 flex flex-col items-center gap-2 text-center ${className ?? ''}`}
    >
      <p className="text-sm text-red-500">{message}</p>
      {detail && <p className="text-xs text-muted">{detail}</p>}
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="mt-2 px-4 py-2 bg-accent text-white text-sm font-medium rounded-full hover:bg-accent-strong disabled:opacity-50 transition-colors"
      >
        {retrying ? 'Retrying…' : 'Try again'}
      </button>
    </div>
  );
}
