'use client';

import type { ReactNode } from 'react';
import { Checkbox } from '@/components/atoms/form/form';
import { Icon } from '@/components/atoms/icon/icon';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

export type SortDirection = 'ascending' | 'descending';

export interface DataTableSort {
  column: string;
  direction: SortDirection;
}

export interface DataTableColumn<Row> {
  id: string;
  /** Column title; also labels the value when rows stack below 640px. */
  header: string;
  cell: (row: Row) => ReactNode;
  /** Makes the header a button that asks for this column's order. */
  sortable?: boolean;
  /** `end` for figures and money. */
  align?: 'start' | 'end';
  /** The title of a stacked row on phones; shown first and without its label. */
  primary?: boolean;
}

export interface DataTableSelection {
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  /** Name of the header checkbox ("Select all prospects"). */
  allLabel: string;
  /** Name of a row checkbox ("Select Creator A"). */
  rowLabel: (key: string) => string;
}

export interface DataTableProps<Row> {
  /** Caption; hidden visually unless `showCaption`. */
  label: string;
  showCaption?: boolean;
  columns: DataTableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  sort?: DataTableSort;
  onSortChange?: (sort: DataTableSort) => void;
  selection?: DataTableSelection;
  /** A DropdownMenu or buttons at the end of each row. */
  rowActions?: (row: Row) => ReactNode;
  /** Header of the actions column, read by screen readers ("Actions"). */
  actionsLabel?: string;
  /** Shown in place of the body when there are no rows: an EmptyState. */
  empty?: ReactNode;
  /** Below the table: Pagination, totals. */
  footer?: ReactNode;
  className?: string;
}

/**
 * Records in rows and columns: sortable headers, row selection, row actions and a footer for
 * pagination. Below 640px every row becomes a stacked card with each value under its label, so
 * nothing scrolls sideways.
 */
export function DataTable<Row>({
  label,
  showCaption = false,
  columns,
  rows,
  rowKey,
  sort,
  onSortChange,
  selection,
  rowActions,
  actionsLabel,
  empty,
  footer,
  className,
}: DataTableProps<Row>) {
  const keys = rows.map(rowKey);
  const chosen = new Set(selection?.selected);
  const allChosen = keys.length > 0 && keys.every((key) => chosen.has(key));

  function toggle(key: string) {
    if (!selection) return;
    const next = new Set(chosen);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    selection.onChange([...next]);
  }

  function toggleAll() {
    if (!selection) return;
    selection.onChange(allChosen ? [] : keys);
  }

  function order(column: string) {
    if (!onSortChange) return;
    const direction: SortDirection =
      sort?.column === column && sort.direction === 'ascending' ? 'descending' : 'ascending';
    onSortChange({ column, direction });
  }

  return (
    <div className={cn('w-data-table', className)}>
      <div className="w-data-table__scroll">
        <table className="w-data-table__table">
          <caption className={showCaption ? 'w-data-table__caption w-text--heading-xs' : undefined}>
            {showCaption ? label : <VisuallyHidden>{label}</VisuallyHidden>}
          </caption>
          <thead>
            <tr>
              {selection && (
                <th scope="col" className="w-data-table__check">
                  <Checkbox checked={allChosen} onChange={toggleAll}>
                    <VisuallyHidden>{selection.allLabel}</VisuallyHidden>
                  </Checkbox>
                </th>
              )}
              {columns.map((column) => {
                const sorted = sort?.column === column.id ? sort.direction : undefined;
                return (
                  <th
                    key={column.id}
                    scope="col"
                    aria-sort={column.sortable ? (sorted ?? 'none') : undefined}
                    className={cn(
                      'w-data-table__head w-text--label-sm',
                      column.align === 'end' && 'w-data-table__cell--end',
                    )}
                  >
                    {column.sortable && onSortChange ? (
                      <button
                        type="button"
                        className="w-data-table__sort"
                        onClick={() => order(column.id)}
                      >
                        {column.header}
                        <Icon
                          size="sm"
                          name={
                            sorted === 'ascending'
                              ? 'caret-up'
                              : sorted === 'descending'
                                ? 'caret-down'
                                : 'caret-up-down'
                          }
                        />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
              {rowActions && (
                <th scope="col" className="w-data-table__actions">
                  {actionsLabel && <VisuallyHidden>{actionsLabel}</VisuallyHidden>}
                </th>
              )}
            </tr>
          </thead>
          {rows.length > 0 && (
            <tbody>
              {rows.map((row) => {
                const key = rowKey(row);
                return (
                  <tr key={key} aria-selected={selection ? chosen.has(key) : undefined}>
                    {selection && (
                      <td className="w-data-table__check">
                        <Checkbox checked={chosen.has(key)} onChange={() => toggle(key)}>
                          <VisuallyHidden>{selection.rowLabel(key)}</VisuallyHidden>
                        </Checkbox>
                      </td>
                    )}
                    {columns.map((column) => (
                      <td
                        key={column.id}
                        data-label={column.header}
                        className={cn(
                          'w-data-table__cell',
                          column.align === 'end' && 'w-data-table__cell--end',
                          column.primary && 'w-data-table__cell--primary',
                        )}
                      >
                        {column.cell(row)}
                      </td>
                    ))}
                    {rowActions && <td className="w-data-table__actions">{rowActions(row)}</td>}
                  </tr>
                );
              })}
            </tbody>
          )}
        </table>
      </div>
      {rows.length === 0 && empty && <div className="w-data-table__empty">{empty}</div>}
      {footer && <div className="w-data-table__footer">{footer}</div>}
    </div>
  );
}
