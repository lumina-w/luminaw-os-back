'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { IconName } from '@/icons/icon-data';
import { cn } from '@/lib/cn';
import type { DisabledState } from '@/lib/disabled';
import { Avatar } from '@/components/atoms/avatar/avatar';
import { Button, IconButton, type ButtonSize } from '@/components/atoms/button/button';
import { Icon } from '@/components/atoms/icon/icon';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';

/** A disabled item explains its reason in a tooltip. */
export type DropdownMenuItem = DisabledState & {
  label: string;
  icon?: IconName;
  /** Renders a link item. */
  href?: string;
  onSelect?: () => void;
  /** Destructive or exit action (delete, sign out). */
  danger?: boolean;
};

/** A signed-in person shown on the trigger: avatar, name and a detail such as the role. */
export interface DropdownMenuIdentity {
  name: string;
  /** Second line under the name, for example the role. */
  detail?: string;
  /** Photo URL; without it the avatar shows the initials. */
  src?: string;
}

export interface DropdownMenuProps {
  /** Trigger text. */
  label: string;
  /** Trigger icon; omit for text-only navigation menus. */
  icon?: IconName;
  /** Icon-only trigger (account menu in a navbar): `label` becomes its accessible name. */
  iconOnly?: boolean;
  items: DropdownMenuItem[];
  variant?: 'secondary' | 'ghost';
  size?: ButtonSize;
  /** Opens to the right edge of the trigger instead of the left. */
  align?: 'start' | 'end';
  /** Shows the person instead of a button: avatar, name and detail. `label` is then unused. */
  identity?: DropdownMenuIdentity;
  className?: string;
  triggerClassName?: string;
}

/**
 * Button that opens a list of actions (ARIA menu button): post actions, account menu, row
 * actions in the OS. With `identity` the trigger shows the signed-in person instead. The list fades and slides in and out; arrows, Home and End move, Enter
 * runs an item, Escape closes and returns to the button.
 */
export function DropdownMenu({
  label,
  icon,
  iconOnly = false,
  items,
  variant = 'ghost',
  size = 'md',
  align = 'start',
  identity,
  className,
  triggerClassName,
}: DropdownMenuProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const entries = useRef<(HTMLElement | null)[]>([]);
  const enabled = items.map((_, index) => index);

  const focusItem = (index: number | undefined) => {
    if (index !== undefined) entries.current[index]?.focus();
  };

  const openMenu = (index: number | undefined) => {
    setOpen(true);
    requestAnimationFrame(() => focusItem(index));
  };

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) root.current?.querySelector<HTMLElement>('.w-menu__trigger')?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [open]);

  const onTriggerKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openMenu(event.key === 'ArrowDown' ? enabled[0] : enabled[enabled.length - 1]);
    }
  };

  const onItemKeyDown = (event: KeyboardEvent, index: number) => {
    const position = enabled.indexOf(index);
    const moves: Record<string, number | undefined> = {
      ArrowDown: enabled[(position + 1) % enabled.length],
      ArrowUp: enabled[(position - 1 + enabled.length) % enabled.length],
      Home: enabled[0],
      End: enabled[enabled.length - 1],
    };
    if (event.key in moves) {
      event.preventDefault();
      focusItem(moves[event.key]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      close(false);
    }
  };

  const run = (item: DropdownMenuItem) => {
    if (item.disabled) return;
    item.onSelect?.();
    close(!item.href);
  };

  return (
    <div className={cn('w-menu', className)} ref={root}>
      {identity ? (
        <button
          aria-controls={`${id}-menu`}
          aria-expanded={open}
          aria-haspopup="menu"
          className={cn('w-menu__trigger', 'w-menu__identity', triggerClassName)}
          id={`${id}-trigger`}
          onClick={() => (open ? close(false) : openMenu(enabled[0]))}
          onKeyDown={onTriggerKeyDown}
          type="button"
        >
          <span aria-hidden="true" className="w-menu__identity-avatar">
            {identity.src ? (
              <Avatar alt="" loading="eager" size="sm" src={identity.src} />
            ) : (
              <Avatar name={identity.name} size="sm" />
            )}
          </span>
          <span className="w-menu__identity-text">
            <span className="w-menu__identity-name">{identity.name}</span>
            {/* The space keeps name and detail apart in the accessible name. */}
            {identity.detail && (
              <>
                {' '}
                <span className="w-menu__identity-detail">{identity.detail}</span>
              </>
            )}
          </span>
          <Icon className="w-menu__identity-caret" name="caret-down" size="sm" />
        </button>
      ) : iconOnly && icon ? (
        <IconButton
          aria-controls={`${id}-menu`}
          aria-expanded={open}
          aria-haspopup="menu"
          className={cn('w-menu__trigger', triggerClassName)}
          icon={icon}
          id={`${id}-trigger`}
          label={label}
          onClick={() => (open ? close(false) : openMenu(enabled[0]))}
          onKeyDown={onTriggerKeyDown}
        />
      ) : (
        <Button
          aria-controls={`${id}-menu`}
          aria-expanded={open}
          aria-haspopup="menu"
          className={cn('w-menu__trigger', triggerClassName)}
          {...(icon ? { icon, variant } : { variant: 'tertiary' as const })}
          id={`${id}-trigger`}
          onClick={() => (open ? close(false) : openMenu(enabled[0]))}
          onKeyDown={onTriggerKeyDown}
          size={size}
        >
          {label}
        </Button>
      )}
      <div
        aria-labelledby={`${id}-trigger`}
        className={cn('w-menu__list', `w-menu__list--${align}`)}
        data-open={open || undefined}
        id={`${id}-menu`}
        role="menu"
      >
        {items.map((item, index) => {
          const reasonId =
            item.disabled && item.disabledReason ? `${id}-reason-${index}` : undefined;
          const common = {
            'aria-describedby': reasonId,
            className: cn('w-menu__item', item.danger && 'w-menu__item--danger'),
            onKeyDown: (event: KeyboardEvent) => onItemKeyDown(event, index),
            ref: (node: HTMLElement | null) => {
              entries.current[index] = node;
            },
            role: 'menuitem',
            tabIndex: -1,
          } as const;
          const content = (
            <>
              {item.icon && <Icon name={item.icon} size="sm" />}
              {item.label}
            </>
          );
          const element =
            item.href && !item.disabled ? (
              <a {...common} href={item.href} onClick={() => run(item)}>
                {content}
              </a>
            ) : (
              <button
                {...common}
                aria-disabled={item.disabled || undefined}
                onClick={() => run(item)}
                type="button"
              >
                {content}
              </button>
            );
          return reasonId ? (
            <Tooltip
              key={item.label}
              id={reasonId}
              content={item.disabledReason}
              strategy="fixed"
              className="w-option-tooltip"
            >
              {element}
            </Tooltip>
          ) : (
            <span className="w-option-tooltip" key={item.label}>
              {element}
            </span>
          );
        })}
      </div>
    </div>
  );
}
