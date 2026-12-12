import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface ListDetailPageProps {
  /** Usually a `PageHeader` with the create action. */
  header?: ReactNode;
  /** Filters and search over the list (`FilterBar`, `SearchField`). */
  toolbar?: ReactNode;
  /** The records: cards, rows or a table. */
  children: ReactNode;
  /** The selected record, beside the list from the large breakpoint and under it below. */
  detail?: ReactNode;
  /** Names the detail region for screen readers ("Selected client"). */
  detailLabel?: string;
  /** Usually `Pagination`. */
  pagination?: ReactNode;
  className?: string;
}

/** Records with their filters and, optionally, the selected one beside them. */
export function ListDetailPage({
  header,
  toolbar,
  children,
  detail,
  detailLabel,
  pagination,
  className,
}: ListDetailPageProps) {
  return (
    <div
      className={cn(
        'w-page',
        'w-list-detail-page',
        detail != null && detail !== false ? 'w-list-detail-page--split' : undefined,
        className,
      )}
    >
      {header}
      {toolbar && <div className="w-list-detail-page__toolbar">{toolbar}</div>}
      <div className="w-list-detail-page__body">
        <div className="w-list-detail-page__list">
          {children}
          {pagination && <div className="w-list-detail-page__pagination">{pagination}</div>}
        </div>
        {detail && (
          <aside className="w-list-detail-page__detail" aria-label={detailLabel}>
            {detail}
          </aside>
        )}
      </div>
    </div>
  );
}
