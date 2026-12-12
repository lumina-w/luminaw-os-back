import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** `solid` is a filled label for site headers, `outline` a blog post tag, `subtle` a tinted label. */
export type BadgeVariant = 'solid' | 'outline' | 'subtle';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode;
  variant?: BadgeVariant;
}

export function Badge({ children, variant = 'solid', className, ...spanProps }: BadgeProps) {
  return (
    <span {...spanProps} className={cn('w-badge', `w-badge--${variant}`, className)}>
      {children}
    </span>
  );
}

export type StatusTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

export interface StatusBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** The state itself ("Live", "Coming soon", "Published"), never an action. */
  children: ReactNode;
  tone?: StatusTone;
}

/** Tinted state label with a dot: product status, post moderation, record state. */
export function StatusBadge({
  children,
  tone = 'success',
  className,
  ...spanProps
}: StatusBadgeProps) {
  return (
    <span {...spanProps} className={cn('w-status-badge', `w-status-badge--${tone}`, className)}>
      <span aria-hidden="true" className="w-status-badge__dot" />
      {children}
    </span>
  );
}
