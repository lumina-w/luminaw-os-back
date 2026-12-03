import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { IconName } from '@/icons/icon-data';
import { cn } from '@/lib/cn';
import type { DisabledState } from '@/lib/disabled';
import { Button, type ButtonSize } from '@/components/atoms/button/button';
import { Icon } from '@/components/atoms/icon/icon';

/** A disabled item shows its `disabledReason` as a caption under the label. */
export type DropdownMenuItem = DisabledState & {
  label: string;
  icon?: IconName;
  /** Renders a link item. */
  href?: string;
  onSelect?: () => void;
  /** Destructive action (delete, sign out of every device). */
  danger?: boolean;
};

export interface DropdownMenuProps {
  /** Trigger text. */
  label: string;
  /** Trigger icon, before the label like every button. */
  icon: IconName;
  items: DropdownMenuItem[];
  variant?: 'secondary' | 'ghost';
  size?: ButtonSize;
  /** Opens to the right edge of the trigger instead of the left. */
  align?: 'start' | 'end';
  className?: string;
}

/**
 * Button that opens a list of actions (ARIA menu button): post actions, account menu, row
 * actions in the OS. The list fades and slides in and out; arrows, Home and End move, Enter
 * runs an item, Escape closes and returns to the button.
 */
export function DropdownMenu({
  label,
  icon,
  items,
  variant = 'ghost',
  size = 'md',
  align = 'start',
  className,
}: DropdownMenuProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const entries = useRef<(HTMLElement | null)[]>([]);
  const enabled = items.flatMap((item, index) => (item.disabled ? [] : [index]));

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
    item.onSelect?.();
    close(!item.href);
  };

  return (
    <div className={cn('w-menu', className)} ref={root}>
      <Button
        aria-controls={`${id}-menu`}
        aria-expanded={open}
        aria-haspopup="menu"
        className="w-menu__trigger"
        icon={icon}
        id={`${id}-trigger`}
        onClick={() => (open ? close(false) : openMenu(enabled[0]))}
        onKeyDown={onTriggerKeyDown}
        size={size}
        variant={variant}
      >
        {label}
        <Icon className="w-menu__caret" name="caret-down" size="sm" />
      </Button>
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
              {item.disabled && item.disabledReason ? (
                <span className="w-menu__text">
                  {item.label}
                  <span aria-hidden="true" className="w-menu__reason" id={reasonId}>
                    {item.disabledReason}
                  </span>
                </span>
              ) : (
                item.label
              )}
            </>
          );
          return item.href && !item.disabled ? (
            <a {...common} href={item.href} key={item.label} onClick={() => run(item)}>
              {content}
            </a>
          ) : (
            <button
              {...common}
              disabled={item.disabled}
              key={item.label}
              onClick={() => run(item)}
              type="button"
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}
