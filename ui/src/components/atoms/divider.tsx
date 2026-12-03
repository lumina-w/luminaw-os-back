import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** `default` separates rows; `strong` opens a section (wavival.dev's ink rule). */
export type DividerVariant = 'default' | 'strong';

export interface DividerProps {
  variant?: DividerVariant;
  /** Centered text between two rules (Blog W's "or"). */
  children?: ReactNode;
  className?: string;
}

export function Divider({ variant = 'default', children, className }: DividerProps) {
  if (children === undefined) {
    return <hr className={cn('w-divider', `w-divider--${variant}`, className)} />;
  }
  return (
    <div
      className={cn('w-divider', 'w-divider--label', `w-divider--${variant}`, className)}
      role="separator"
    >
      <span className="w-divider__label">{children}</span>
    </div>
  );
}
