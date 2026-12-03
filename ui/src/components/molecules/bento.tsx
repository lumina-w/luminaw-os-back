import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface BentoProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'ul' | 'ol';
  children: ReactNode;
  cells?: boolean;
}
/** Responsive grid; callers provide list items when using a list container. */
export function Bento({
  as: Tag = 'div',
  cells = false,
  className,
  children,
  ...props
}: BentoProps) {
  return (
    <Tag className={cn('w-bento', cells && 'w-bento--cells', className)} {...props}>
      {children}
    </Tag>
  );
}
