import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface ListingPageProps {
  /** Usually a `PageHeader` (`size="hero"` on a home page). */
  header?: ReactNode;
  /** A highlighted item above the list. */
  featured?: ReactNode;
  /** Filters, sort and view toggles; `stickyToolbar` keeps them under the site header. */
  toolbar?: ReactNode;
  stickyToolbar?: boolean;
  /** The items: cards or rows. */
  children: ReactNode;
  /** Usually `Pagination`. */
  pagination?: ReactNode;
  /** Full-width bands after the list: newsletter, call to action. */
  after?: ReactNode;
  className?: string;
}

/** A feed of items: home, category and search pages. Only the items are required. */
export function ListingPage({
  header,
  featured,
  toolbar,
  stickyToolbar = false,
  children,
  pagination,
  after,
  className,
}: ListingPageProps) {
  return (
    <div className={cn('w-page', 'w-listing-page', className)}>
      {header}
      {featured && <div className="w-listing-page__featured">{featured}</div>}
      {toolbar && (
        <div
          className={cn(
            'w-listing-page__toolbar',
            stickyToolbar && 'w-listing-page__toolbar--sticky',
          )}
        >
          {toolbar}
        </div>
      )}
      <div className="w-listing-page__items">{children}</div>
      {pagination && <div className="w-listing-page__pagination">{pagination}</div>}
      {after && <div className="w-listing-page__after">{after}</div>}
    </div>
  );
}
