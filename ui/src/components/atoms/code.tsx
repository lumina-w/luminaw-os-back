import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface CodeProps {
  children: ReactNode;
  className?: string;
}

/** Inline code inside prose: commands, file names, values. */
export function Code({ children, className }: CodeProps) {
  return <code className={cn('w-code', className)}>{children}</code>;
}
