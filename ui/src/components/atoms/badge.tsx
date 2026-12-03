import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** `solid` is wavival.dev's filled label, `outline` Blog W's tag, `subtle` a tinted label. */
export type BadgeVariant = 'solid' | 'outline' | 'subtle';

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export function Badge({ children, variant = 'solid', className }: BadgeProps) {
  return <span className={cn('w-badge', `w-badge--${variant}`, className)}>{children}</span>;
}

export type StatusTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

export interface StatusBadgeProps {
  /** The state itself ("Live", "Coming soon", "Published"), never an action. */
  children: ReactNode;
  tone?: StatusTone;
  className?: string;
}

/** Tinted state label with a dot: product status, post moderation, record state. */
export function StatusBadge({ children, tone = 'neutral', className }: StatusBadgeProps) {
  return (
    <span className={cn('w-status-badge', `w-status-badge--${tone}`, className)}>
      <span aria-hidden="true" className="w-status-badge__dot" />
      {children}
    </span>
  );
}
