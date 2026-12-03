import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { StatusTone } from '@/components/atoms/badge/badge';

export type StatusDotSize = 'md' | 'lg';

export interface StatusDotProps {
  tone?: StatusTone;
  size?: StatusDotSize;
  /** State shown next to the dot ("Available"). Without it the dot is decorative. */
  children?: ReactNode;
  className?: string;
}

export function StatusDot({ tone = 'success', size = 'md', children, className }: StatusDotProps) {
  const dot = (
    <span
      aria-hidden="true"
      className={cn('w-status-dot', `w-status-dot--${tone}`, `w-status-dot--${size}`)}
    />
  );
  return (
    <span className={cn('w-status', className)}>
      {dot}
      {children}
    </span>
  );
}
