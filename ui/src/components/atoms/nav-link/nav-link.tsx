import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { externalRel } from '@/lib/link';
import { Icon } from '@/components/atoms/icon/icon';

/**
 * - bar: site header links (wavival.dev, Lúmina W page). An underline grows on hover and a
 *   brand blue bar marks the current page.
 * - pill: app navigation (Lúmina W OS, Blog W panel). The current page gets a tinted fill.
 */
export type NavLinkVariant = 'bar' | 'pill';

export interface NavLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: ReactNode;
  variant?: NavLinkVariant;
  current?: boolean;
  /** Opens another site in a new tab; shows the external icon before the label. */
  external?: boolean;
}

export function NavLink({
  variant = 'bar',
  current = false,
  external = false,
  target,
  rel,
  className,
  children,
  ...props
}: NavLinkProps) {
  const finalTarget = external ? (target ?? '_blank') : target;
  return (
    <a
      aria-current={current ? 'page' : undefined}
      className={cn('w-nav-link', `w-nav-link--${variant}`, className)}
      rel={externalRel(finalTarget, rel)}
      target={finalTarget}
      {...props}
    >
      {external && <Icon name="arrow-square-out" size="sm" />}
      <span className="w-nav-link__label">{children}</span>
    </a>
  );
}
