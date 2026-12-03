import { cn } from '../../lib/cn';

export interface PaginationProps {
  page: number;
  pages: number;
  onPageChange: (page: number) => void;
  label: string;
  previousLabel: string;
  nextLabel: string;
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
  pageLabel,
  className,
}: PaginationProps) {
  if (pages < 2) return null;
  const shown = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);
  return (
    <nav aria-label={label} className={cn('w-pagination', className)}>
      {page > 1 && (
        <button type="button" onClick={() => onPageChange(page - 1)}>
          {previousLabel}
        </button>
      )}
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
      {page < pages && (
        <button type="button" onClick={() => onPageChange(page + 1)}>
          {nextLabel}
        </button>
      )}
    </nav>
  );
}
