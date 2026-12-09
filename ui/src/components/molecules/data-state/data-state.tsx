import type { ReactNode } from 'react';
import { Spinner } from '@/components/atoms/spinner/spinner';
import { EmptyState } from '@/components/molecules/empty-state/empty-state';
import { Notice } from '@/components/molecules/notice/notice';
import { cn } from '@/lib/cn';

export type DataStatus = 'loading' | 'error' | 'empty' | 'ready';

export interface DataStateMessage {
  title: ReactNode;
  description?: ReactNode;
  /** A button: retry, create the first record, clear filters. */
  action?: ReactNode;
}

export interface DataStateProps {
  status: DataStatus;
  /** Read by screen readers while loading ("Loading prospects"). */
  loadingLabel: string;
  /** Shown instead of the spinner while loading: a skeleton of the content. */
  loading?: ReactNode;
  error: DataStateMessage;
  empty: DataStateMessage;
  /** The data, rendered only when `status` is `ready`. */
  children?: ReactNode;
  className?: string;
}

/** The one switch between loading, error, empty and the data, so every screen says the same. */
export function DataState({
  status,
  loadingLabel,
  loading,
  error,
  empty,
  children,
  className,
}: DataStateProps) {
  if (status === 'ready') return <>{children}</>;
  return (
    <div
      className={cn('w-data-state', `w-data-state--${status}`, className)}
      aria-busy={status === 'loading' || undefined}
    >
      {status === 'loading' && (loading ?? <Spinner label={loadingLabel} size="lg" />)}
      {status === 'error' && (
        <Notice tone="danger" title={error.title}>
          {error.description}
          {error.action && <div className="w-data-state__action">{error.action}</div>}
        </Notice>
      )}
      {status === 'empty' && (
        <EmptyState title={empty.title} description={empty.description} action={empty.action} />
      )}
    </div>
  );
}
