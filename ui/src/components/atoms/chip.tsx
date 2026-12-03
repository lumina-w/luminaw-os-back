import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface ChipProps {
  children: ReactNode;
  /** Visible counter (posts per tag); read after the text. */
  count?: number;
  className?: string;
}

/** Static label for a tag, tool or technology. */
export function Chip({ children, count, className }: ChipProps) {
  return (
    <span className={cn('w-chip', className)}>
      {children}
      {count !== undefined && (
        <>
          {' '}
          <span className="w-chip__count">{count}</span>
        </>
      )}
    </span>
  );
}

export interface FilterChipProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>, ChipProps {
  /** Filter on or off, exposed as `aria-pressed`. */
  selected: boolean;
}

/** Toggle chip for filters (Blog W tags, list views). */
export function FilterChip({
  children,
  count,
  selected,
  className,
  type = 'button',
  ...props
}: FilterChipProps) {
  return (
    <button
      aria-pressed={selected}
      className={cn('w-chip', 'w-chip--filter', className)}
      type={type}
      {...props}
    >
      {children}
      {count !== undefined && (
        <>
          {' '}
          <span className="w-chip__count">{count}</span>
        </>
      )}
    </button>
  );
}
