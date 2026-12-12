'use client';

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type { IconName } from '@/icons/icon-data';
import { cn } from '@/lib/cn';
import type { DisabledState } from '@/lib/disabled';
import { Icon } from '@/components/atoms/icon/icon';
import { DisabledReason } from '@/components/atoms/tooltip/tooltip';

/** A disabled tab shows its `disabledReason` in a tooltip. */
export type TabItem = DisabledState & {
  value: string;
  label: string;
  /** Glyph before the label. */
  icon: IconName;
  content: ReactNode;
};

export interface TabsProps {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Names the tab list ("Account settings"). */
  label: string;
  className?: string;
}

/**
 * Switches between panels of one view (settings sections, code and preview). The selected tab
 * carries the brand blue bar, which slides between tabs. Arrows, Home and End move and select;
 * Tab goes into the panel. The panel area eases to the height of the selected panel, so a dialog
 * or card around the tabs grows and shrinks smoothly instead of jumping.
 */
export function Tabs({ items, value, defaultValue, onValueChange, label, className }: TabsProps) {
  const id = useId();
  const firstEnabled = items.find((item) => !item.disabled)?.value;
  const [internal, setInternal] = useState(defaultValue ?? firstEnabled);
  const requested = value ?? internal;
  const current = items.some((item) => item.value === requested && !item.disabled)
    ? requested
    : firstEnabled;
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const enabled = items.flatMap((item, index) => (item.disabled ? [] : [index]));
  const currentIndex = items.findIndex((item) => item.value === current);
  const [height, setHeight] = useState<number>();
  const [resizing, setResizing] = useState(false);

  useLayoutEffect(() => {
    const panel = document.getElementById(`${id}-panel-${currentIndex}`);
    if (!panel || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      setHeight((previous) => {
        const next = panel.offsetHeight;
        if (previous !== undefined && previous !== next) setResizing(true);
        return next;
      });
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [id, currentIndex]);

  function select(index: number) {
    const item = items[index]!;
    setInternal(item.value);
    onValueChange?.(item.value);
    tabs.current[index]?.focus();
  }

  function onKeyDown(event: KeyboardEvent, index: number) {
    const position = enabled.indexOf(index);
    const moves: Record<string, number | undefined> = {
      ArrowRight: enabled[(position + 1) % enabled.length],
      ArrowLeft: enabled[(position - 1 + enabled.length) % enabled.length],
      Home: enabled[0],
      End: enabled[enabled.length - 1],
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    select(moves[event.key]!);
  }

  return (
    <div className={cn('w-tabs', className)}>
      <div aria-label={label} className="w-tabs__list" role="tablist">
        {items.map((item, index) => {
          const selected = item.value === current;
          const hint = item.disabled && item.disabledReason ? `${id}-reason-${index}` : undefined;
          return (
            <DisabledReason
              id={hint}
              key={item.value}
              reason={item.disabledReason}
              strategy="fixed"
            >
              <button
                aria-controls={`${id}-panel-${index}`}
                aria-describedby={hint}
                aria-selected={selected}
                className="w-tabs__tab"
                disabled={item.disabled}
                id={`${id}-tab-${index}`}
                onClick={() => select(index)}
                onKeyDown={(event) => onKeyDown(event, index)}
                ref={(node) => {
                  tabs.current[index] = node;
                }}
                role="tab"
                tabIndex={selected ? 0 : -1}
                type="button"
              >
                <Icon name={item.icon} size="sm" />
                {item.label}
              </button>
            </DisabledReason>
          );
        })}
      </div>
      <div
        className="w-tabs__panels"
        data-resizing={resizing || undefined}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget) setResizing(false);
        }}
        style={height === undefined ? undefined : { height }}
      >
        {items.map((item, index) => (
          <div
            aria-labelledby={`${id}-tab-${index}`}
            className="w-tabs__panel"
            hidden={item.value !== current}
            id={`${id}-panel-${index}`}
            key={item.value}
            role="tabpanel"
            // The APG tabs pattern makes the panel focusable so Tab reaches text-only panels.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
          >
            {item.content}
          </div>
        ))}
      </div>
    </div>
  );
}
