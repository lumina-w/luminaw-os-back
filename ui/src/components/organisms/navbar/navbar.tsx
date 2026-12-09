'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button, IconButton } from '@/components/atoms/button/button';
import {
  LanguageToggle,
  ThemeToggle,
  type LanguageToggleProps,
  type Theme,
} from '@/components/atoms/toggles/toggles';
import { NavLink } from '@/components/atoms/nav-link/nav-link';
import {
  DropdownMenu,
  type DropdownMenuIdentity,
  type DropdownMenuItem,
} from '@/components/molecules/dropdown-menu/dropdown-menu';
import type { IconName } from '@/icons/icon-data';
import { cn } from '@/lib/cn';

export interface NavbarLink {
  href: string;
  label: string;
  current?: boolean;
  external?: boolean;
}

export interface NavbarGroup {
  label: string;
  items: Pick<NavbarLink, 'href' | 'label'>[];
}

/**
 * Signed-in account menu in place of the CTA: a `user` icon button named with the account label
 * opens its actions (profile, sign out). Put the exit action last with `danger`. Items are text
 * only. With `identity` the trigger shows the person (avatar, name, role) instead.
 */
export interface NavbarAccount {
  label: string;
  identity?: DropdownMenuIdentity;
  items: Omit<DropdownMenuItem, 'icon'>[];
}

export interface NavbarProps {
  brand: ReactNode;
  links: (NavbarLink | NavbarGroup)[];
  label: string;
  openLabel: string;
  closeLabel: string;
  /** Primary action for visitors. Ignored when `account` is given. */
  cta?: { href: string; label: string; icon: IconName };
  /** Signed-in apps (OS, dashboards): the account menu replaces the CTA. */
  account?: NavbarAccount;
  /** App search (`ModuleSearch`), shown on desktop and mobile next to the menu toggle. */
  search?: ReactNode;
  /**
   * App status after the search, shown on desktop and mobile: a sync indicator built from an
   * `IconButton` (`cloud-check`, `cloud-arrow-up`, `cloud-slash`, `cloud-warning`) in a `Tooltip`.
   */
  status?: ReactNode;
  language: LanguageToggleProps;
  theme: { value: Theme; label: string; onChange: (theme: Theme) => void };
  defaultOpen?: boolean;
  variant?: 'lumina' | 'wavival';
  className?: string;
}

/** Drops an icon a JavaScript caller passes anyway: navbar menus are text only. */
function withoutIcon(item: Omit<DropdownMenuItem, 'icon'>): DropdownMenuItem {
  return Object.fromEntries(
    Object.entries(item).filter(([key]) => key !== 'icon'),
  ) as DropdownMenuItem;
}

/** Responsive site navigation. Routes belong to the consuming product. */
export function Navbar({
  brand,
  links,
  label,
  openLabel,
  closeLabel,
  cta,
  account,
  search,
  status,
  language,
  theme,
  defaultOpen = false,
  variant = 'lumina',
  className,
}: NavbarProps) {
  const [open, setOpen] = useState(defaultOpen);
  const menuId = useId();
  const toggleRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        setOpen(false);
        toggleRef.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  const action = (mobile: boolean) =>
    account ? (
      <DropdownMenu
        align="end"
        className="w-navbar__account"
        icon="user"
        iconOnly
        identity={account.identity}
        items={account.items.map((item) => ({
          ...withoutIcon(item),
          onSelect: mobile
            ? () => {
                setOpen(false);
                item.onSelect?.();
              }
            : item.onSelect,
        }))}
        label={account.label}
        size="compact"
      />
    ) : cta ? (
      <Button
        href={cta.href}
        icon={cta.icon}
        size="compact"
        className="w-navbar__cta"
        onClick={mobile ? () => setOpen(false) : undefined}
      >
        {cta.label}
      </Button>
    ) : null;

  return (
    <header className={cn('w-navbar', `w-navbar--${variant}`, className)}>
      <div className="w-navbar__inner">
        {brand}
        <nav aria-label={label} className="w-navbar__nav" id={menuId} data-open={open}>
          <ul className="w-navbar__links">
            {links.map((link) => (
              <li key={'href' in link ? link.href : link.label}>
                {'items' in link ? (
                  <DropdownMenu
                    label={link.label}
                    triggerClassName="w-nav-link w-nav-link--bar w-navbar__dropdown-trigger"
                    size="compact"
                    items={link.items.map((item) => ({
                      href: item.href,
                      label: item.label,
                      onSelect: () => setOpen(false),
                    }))}
                  />
                ) : (
                  <NavLink
                    href={link.href}
                    current={link.current}
                    external={link.external}
                    onClick={() => setOpen(false)}
                  >
                    {link.label}
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
          <div className="w-navbar__mobile-actions">
            <LanguageToggle {...language} />
            <ThemeToggle theme={theme.value} label={theme.label} onThemeChange={theme.onChange} />
            {action(true)}
          </div>
        </nav>
        {(status || search) && (
          <div className="w-navbar__search">
            {search}
            {status}
          </div>
        )}
        <span ref={toggleRef} className="w-navbar__toggle">
          <IconButton
            icon={open ? 'x' : 'list'}
            label={open ? closeLabel : openLabel}
            aria-controls={menuId}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          />
        </span>
        <div className="w-navbar__desktop-actions">
          <LanguageToggle {...language} />
          <ThemeToggle theme={theme.value} label={theme.label} onThemeChange={theme.onChange} />
          {action(false)}
        </div>
      </div>
    </header>
  );
}
