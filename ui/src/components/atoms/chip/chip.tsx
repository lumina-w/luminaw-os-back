'use client';

import {
  useId,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';
import { describedBy, type DisabledState } from '@/lib/disabled';
import { DisabledReason } from '@/components/atoms/tooltip/tooltip';

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode;
  /** Visible counter (posts per tag); read after the text. */
  count?: number;
}

/** Static label for a tag, tool or technology. */
export function Chip({ children, count, className, ...spanProps }: ChipProps) {
  return (
    <span {...spanProps} className={cn('w-chip', className)}>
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

export type FilterChipProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children' | 'disabled'
> &
  ChipProps &
  DisabledState & {
    /** Filter on or off, exposed as `aria-pressed`. */
    selected: boolean;
  };

const blockClick = (event: MouseEvent) => event.preventDefault();

/**
 * Toggle chip for filters (blog post tags, list views). Disabled uses `aria-disabled`, so it stays
 * focusable and shows `disabledReason` on hover and focus.
 */
export function FilterChip({
  children,
  count,
  selected,
  className,
  type = 'button',
  disabled,
  disabledReason,
  onClick,
  ...props
}: FilterChipProps) {
  const id = useId();
  const hint = disabled && disabledReason ? id : undefined;
  return (
    <DisabledReason id={hint} reason={disabledReason}>
      <button
        aria-pressed={selected}
        className={cn('w-chip', 'w-chip--filter', className)}
        type={type}
        {...props}
        aria-describedby={describedBy(props['aria-describedby'], hint)}
        aria-disabled={disabled || undefined}
        onClick={disabled ? blockClick : onClick}
      >
        {children}
        {count !== undefined && (
          <>
            {' '}
            <span className="w-chip__count">{count}</span>
          </>
        )}
      </button>
    </DisabledReason>
  );
}
