'use client';

import { useId, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { describedBy, type DisabledState } from '@/lib/disabled';
import { externalRel } from '@/lib/link';
import { Icon } from '@/components/atoms/icon/icon';
import { DisabledReason } from '@/components/atoms/tooltip/tooltip';

/**
 * - bar: site header links (marketing sites, landing pages). An underline grows on hover and a
 *   brand blue bar marks the current page.
 * - pill: app navigation (dashboards, admin panels). The current page gets a tinted fill.
 */
export type NavLinkVariant = 'bar' | 'pill';

export type NavLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> &
  DisabledState & {
    href: string;
    children: ReactNode;
    variant?: NavLinkVariant;
    current?: boolean;
    /** Opens another site in a new tab; shows the external icon before the label. */
    external?: boolean;
    /** Short state after the label ("Planned", "Beta"); names a state, never an action. */
    badge?: ReactNode;
  };

const blockClick = (event: MouseEvent) => event.preventDefault();

/**
 * Disabled keeps the link focusable through `aria-disabled`, drops its destination and shows
 * `disabledReason` on hover and focus (a section that is not built yet).
 */
export function NavLink({
  variant = 'bar',
  current = false,
  external = false,
  target,
  rel,
  className,
  children,
  badge,
  disabled,
  disabledReason,
  href,
  onClick,
  ...props
}: NavLinkProps) {
  const id = useId();
  const hint = disabled && disabledReason ? id : undefined;
  const finalTarget = external ? (target ?? '_blank') : target;
  return (
    <DisabledReason id={hint} reason={disabledReason}>
      <a
        aria-current={current && !disabled ? 'page' : undefined}
        className={cn('w-nav-link', `w-nav-link--${variant}`, className)}
        rel={disabled ? undefined : externalRel(finalTarget, rel)}
        target={disabled ? undefined : finalTarget}
        {...props}
        href={disabled ? undefined : href}
        role={disabled ? 'link' : props.role}
        tabIndex={disabled ? 0 : props.tabIndex}
        aria-disabled={disabled || undefined}
        aria-describedby={describedBy(props['aria-describedby'], hint)}
        onClick={disabled ? blockClick : onClick}
      >
        {external && <Icon name="arrow-square-out" size="sm" />}
        <span className="w-nav-link__label">{children}</span>
        {badge !== undefined && <span className="w-nav-link__badge">{badge}</span>}
      </a>
    </DisabledReason>
  );
}
