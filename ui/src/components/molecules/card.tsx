import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  as?: 'article' | 'div' | 'section';
  /** A flat card can sit inside an already bordered surface. */
  variant?: 'bordered' | 'flat';
}
/** A surface for one piece of content; links and actions remain separate controls. */
export function Card({
  as: Tag = 'article',
  variant = 'bordered',
  className,
  children,
  ...props
}: CardProps) {
  return (
    <Tag className={cn('w-card', `w-card--${variant}`, className)} {...props}>
      {children}
    </Tag>
  );
}
