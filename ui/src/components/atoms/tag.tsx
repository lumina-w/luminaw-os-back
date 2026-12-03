import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** `outline` is the default blue tag; `ghost` a quieter one for dense lists. */
export type TagVariant = 'outline' | 'ghost';

export interface TagProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: ReactNode;
  variant?: TagVariant;
  /** The tag whose page is on display; filled with the brand blue. */
  current?: boolean;
}

/** Linked topic tag (Blog W post tags, tag index). A static label is `Badge`. */
export function Tag({
  variant = 'outline',
  current = false,
  className,
  children,
  ...props
}: TagProps) {
  return (
    <a
      aria-current={current ? 'page' : undefined}
      className={cn('w-tag', `w-tag--${variant}`, className)}
      {...props}
    >
      {children}
    </a>
  );
}
