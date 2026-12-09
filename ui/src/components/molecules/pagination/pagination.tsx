'use client';

import { cn } from '@/lib/cn';
import { useId } from 'react';
import { DisabledReason } from '@/components/atoms/tooltip/tooltip';

export interface PaginationProps {
  page: number;
  pages: number;
  onPageChange: (page: number) => void;
  label: string;
  previousLabel: string;
  nextLabel: string;
  previousDisabledReason: string;
  nextDisabledReason: string;
  pageLabel: (page: number) => string;
  className?: string;
}

/** Controlled pagination. Labels come from the consuming product. */
export function Pagination({
  page,
  pages,
  onPageChange,
  label,
  previousLabel,
  nextLabel,
  previousDisabledReason,
  nextDisabledReason,
  pageLabel,
  className,
}: PaginationProps) {
  const id = useId();
  const previousDisabled = page <= 1 || pages < 1;
  const nextDisabled = page >= pages || pages < 1;
  const shown = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);
  return (
    <nav aria-label={label} className={cn('w-pagination', className)}>
      <DisabledReason
        id={previousDisabled ? `${id}-previous` : undefined}
        reason={previousDisabledReason}
      >
        <button
          type="button"
          aria-disabled={previousDisabled || undefined}
          aria-describedby={previousDisabled ? `${id}-previous` : undefined}
          onClick={() => {
            if (!previousDisabled) onPageChange(page - 1);
          }}
        >
          {previousLabel}
        </button>
      </DisabledReason>
      <ol>
        {shown.map((n, index) => (
          <li key={n}>
            {index > 0 && n - (shown[index - 1] ?? n) > 1 && <span aria-hidden="true">…</span>}
            <button
              type="button"
              aria-current={n === page ? 'page' : undefined}
              aria-label={pageLabel(n)}
              onClick={() => onPageChange(n)}
            >
              {n}
            </button>
          </li>
        ))}
      </ol>
      <DisabledReason id={nextDisabled ? `${id}-next` : undefined} reason={nextDisabledReason}>
        <button
          type="button"
          aria-disabled={nextDisabled || undefined}
          aria-describedby={nextDisabled ? `${id}-next` : undefined}
          onClick={() => {
            if (!nextDisabled) onPageChange(page + 1);
          }}
        >
          {nextLabel}
        </button>
      </DisabledReason>
    </nav>
  );
}
