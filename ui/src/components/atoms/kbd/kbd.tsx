import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Kbd({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  return (
    <kbd className={cn('w-kbd', className)} {...props}>
      {children}
    </kbd>
  );
}
