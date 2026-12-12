import type { ReactNode } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface FilterToolbarProps {
  /** Names the toolbar ("Filter prospects"). */
  label: string;
  /** A SearchField. */
  search?: ReactNode;
  /** Pickers: Select, SegmentedFilter, DateInput, FilterBar. Kept in the order given. */
  filters?: ReactNode;
  /** A view switch (list or board), on the right. */
  view?: ReactNode;
  /** Buttons on the right: export, create. */
  actions?: ReactNode;
  /** The result count ("38 prospects"), announced politely when it changes. */
  summary?: ReactNode;
  /** Shows a tertiary button that resets every filter. */
  onClear?: () => void;
  clearLabel?: string;
  className?: string;
}

/**
 * Search, filters, view switch and actions above a list, table or board. Every part is optional;
 * the row wraps on small screens and the search takes the whole first line.
 */
export function FilterToolbar({
  label,
  search,
  filters,
  view,
  actions,
  summary,
  onClear,
  clearLabel,
  className,
}: FilterToolbarProps) {
  return (
    <div role="toolbar" aria-label={label} className={cn('w-filter-toolbar', className)}>
      {search && <div className="w-filter-toolbar__search">{search}</div>}
      {filters && <div className="w-filter-toolbar__filters">{filters}</div>}
      {(view || actions) && (
        <div className="w-filter-toolbar__end">
          {view}
          {actions}
        </div>
      )}
      {(summary || (onClear && clearLabel)) && (
        <div className="w-filter-toolbar__summary">
          {summary && (
            <Text variant="body-sm" tone="secondary" aria-live="polite">
              {summary}
            </Text>
          )}
          {onClear && clearLabel && (
            <Button variant="tertiary" size="compact" onClick={onClear}>
              {clearLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
