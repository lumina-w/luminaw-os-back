import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface FloatingActionsProps {
  children: ReactNode;
  label: string;
  className?: string;
}
/** Stack of persistent shortcuts. The caller supplies the actions and their behavior. */
export function FloatingActions({ children, label, className }: FloatingActionsProps) {
  return (
    <div role="group" aria-label={label} className={cn('w-floating-actions', className)}>
      {children}
    </div>
  );
}
