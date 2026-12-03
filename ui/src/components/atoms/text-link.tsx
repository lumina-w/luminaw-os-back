import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { externalRel } from '../../lib/link';

/**
 * Plain links. `inline` sits in prose; `list` is for footer and navigation lists and turns
 * blue on the current page. The uppercase action link is `Button` with `variant="tertiary"`.
 */
export type TextLinkVariant = 'inline' | 'list';

export interface TextLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: ReactNode;
  variant?: TextLinkVariant;
  /** Marks the link to the page on display (`aria-current="page"`). */
  current?: boolean;
}

export function TextLink({
  variant = 'inline',
  current = false,
  target,
  rel,
  className,
  children,
  ...props
}: TextLinkProps) {
  return (
    <a
      aria-current={current ? 'page' : undefined}
      className={cn('w-text-link', `w-text-link--${variant}`, className)}
      rel={externalRel(target, rel)}
      target={target}
      {...props}
    >
      {children}
    </a>
  );
}
