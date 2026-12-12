import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** `default` separates rows; `strong` opens a section (an ink rule). */
export type DividerVariant = 'default' | 'strong';

export interface DividerProps {
  variant?: DividerVariant;
  /** Centered text between two rules (an "or" in a sign-in form). */
  children?: ReactNode;
  className?: string;
}

export function Divider({ variant = 'default', children, className }: DividerProps) {
  if (children === undefined) {
    return <hr className={cn('w-divider', `w-divider--${variant}`, className)} />;
  }
  return (
    <div className={cn('w-divider', 'w-divider--label', `w-divider--${variant}`, className)}>
      <span className="w-divider__label">{children}</span>
    </div>
  );
}
