import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { externalRel } from '@/lib/link';
import { Icon } from '@/components/atoms/icon/icon';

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
  /** Opens another site in a new tab; shows the external icon before the text. */
  external?: boolean;
}

export function TextLink({
  variant = 'inline',
  current = false,
  external = false,
  target,
  rel,
  className,
  children,
  ...props
}: TextLinkProps) {
  const finalTarget = external ? (target ?? '_blank') : target;
  return (
    <a
      aria-current={current ? 'page' : undefined}
      className={cn('w-text-link', `w-text-link--${variant}`, className)}
      rel={externalRel(finalTarget, rel)}
      target={finalTarget}
      {...props}
    >
      {external && <Icon className="w-text-link__icon" name="arrow-square-out" size="sm" />}
      {children}
    </a>
  );
}
