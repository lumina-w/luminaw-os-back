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
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

export interface NavbarLink {
  href: string;
  label: string;
  current?: boolean;
  external?: boolean;
  icon?: IconName;
}

export interface NavbarGroup {
  label: string;
  items: Pick<NavbarLink, 'href' | 'label' | 'icon'>[];
}

/**
 * Signed-in account menu in place of the CTA: a button with the account label that opens its
 * actions (profile, sign out). Put the exit action last with `danger`. With `identity` the
 * trigger shows the person (avatar, name, role) instead of the button.
 */
export interface NavbarAccount {
  label: string;
  icon?: IconName;
  identity?: DropdownMenuIdentity;
  items: DropdownMenuItem[];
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
  language: LanguageToggleProps;
  theme: { value: Theme; label: string; onChange: (theme: Theme) => void };
  defaultOpen?: boolean;
  variant?: 'lumina' | 'wavival';
  className?: string;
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
        icon={account.icon ?? 'user'}
        identity={account.identity}
        items={
          mobile
            ? account.items.map((item) => ({
                ...item,
                onSelect: () => {
                  setOpen(false);
                  item.onSelect?.();
                },
              }))
            : account.items
        }
        label={account.label}
        size="compact"
        variant="secondary"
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
                    {link.icon && <Icon name={link.icon} size="sm" />}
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
