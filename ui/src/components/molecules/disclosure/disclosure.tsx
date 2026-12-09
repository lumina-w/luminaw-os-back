'use client';

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from '@/components/atoms/icon/icon';

export type DisclosureIndicator = 'caret' | 'plus';
export type DisclosureHeadingLevel = 2 | 3 | 4;

export interface DisclosureProps {
  /** Button label that toggles the panel. */
  summary: ReactNode;
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional trailing metadata next to the summary (count, status, duration). */
  meta?: ReactNode;
  /** Caret rotates 180deg; plus rotates 45deg (commonly used in FAQs). */
  indicator?: DisclosureIndicator;
  /** Wraps the trigger button in a heading element for section/FAQ outlines. */
  headingLevel?: DisclosureHeadingLevel;
  disabled?: boolean;
  id?: string;
  className?: string;
  onTriggerKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

function HeadingWrapper({
  level,
  children,
}: {
  level?: DisclosureHeadingLevel;
  children: ReactNode;
}) {
  if (level === 2) return <h2 className="w-disclosure__heading">{children}</h2>;
  if (level === 3) return <h3 className="w-disclosure__heading">{children}</h3>;
  if (level === 4) return <h4 className="w-disclosure__heading">{children}</h4>;
  return <>{children}</>;
}

/**
 * Single collapsible section with an accessible trigger button and smooth height transition.
 */
export function Disclosure({
  summary,
  children,
  open,
  defaultOpen = false,
  onOpenChange,
  meta,
  indicator = 'caret',
  headingLevel,
  disabled = false,
  id,
  className,
  onTriggerKeyDown,
}: DisclosureProps) {
  const autoId = useId();
  const baseId = id ?? autoId;
  const triggerId = `${baseId}-trigger`;
  const panelId = `${baseId}-panel`;
  const [internal, setInternal] = useState(defaultOpen);
  const isOpen = open !== undefined ? open : internal;

  const toggle = () => {
    if (disabled) return;
    const next = !isOpen;
    if (open === undefined) setInternal(next);
    onOpenChange?.(next);
  };

  return (
    <div
      className={cn('w-disclosure', className)}
      data-indicator={indicator}
      data-open={isOpen ? 'true' : undefined}
    >
      <HeadingWrapper level={headingLevel}>
        <button
          aria-controls={panelId}
          aria-expanded={isOpen}
          className="w-disclosure__trigger"
          disabled={disabled}
          id={triggerId}
          onClick={toggle}
          onKeyDown={onTriggerKeyDown}
          type="button"
        >
          <span className="w-disclosure__summary">{summary}</span>
          {meta && <span className="w-disclosure__meta">{meta}</span>}
          <Icon
            className="w-disclosure__icon"
            name={indicator === 'plus' ? 'plus' : 'caret-down'}
            size="sm"
          />
        </button>
      </HeadingWrapper>
      <div
        aria-labelledby={triggerId}
        className="w-disclosure__panel"
        data-open={isOpen ? 'true' : undefined}
        id={panelId}
        inert={!isOpen}
        role="region"
      >
        <div className="w-disclosure__inner">
          <div className="w-disclosure__body">{children}</div>
        </div>
      </div>
    </div>
  );
}

export interface AccordionItem {
  id: string;
  summary: ReactNode;
  content: ReactNode;
  meta?: ReactNode;
  disabled?: boolean;
}

export interface AccordionProps {
  items: AccordionItem[];
  /** Allows more than one item to stay open at once (default: false). */
  multiple?: boolean;
  value?: string | string[];
  defaultValue?: string | string[];
  onValueChange?: (openIds: string[]) => void;
  indicator?: DisclosureIndicator;
  headingLevel?: DisclosureHeadingLevel;
  className?: string;
}

function toList(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * Stacked list of disclosures with hairline dividers and arrow-key navigation between triggers.
 */
export function Accordion({
  items,
  multiple = false,
  value,
  defaultValue,
  onValueChange,
  indicator = 'caret',
  headingLevel,
  className,
}: AccordionProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [internal, setInternal] = useState<string[]>(() => toList(defaultValue));
  const isControlled = value !== undefined;
  const openIds = isControlled ? toList(value) : internal;

  const setOpen = (itemId: string, nextOpen: boolean) => {
    let next: string[];
    if (multiple) {
      next = nextOpen
        ? [...openIds.filter((x) => x !== itemId), itemId]
        : openIds.filter((x) => x !== itemId);
    } else {
      next = nextOpen ? [itemId] : [];
    }
    if (!isControlled) setInternal(next);
    onValueChange?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const target = event.currentTarget;
    const triggers = Array.from(
      rootRef.current?.querySelectorAll<HTMLButtonElement>(
        '.w-disclosure__trigger:not(:disabled)',
      ) ?? [],
    );
    const index = triggers.indexOf(target);
    if (index === -1 || triggers.length === 0) return;

    let nextIndex: number | undefined;
    if (event.key === 'ArrowDown') nextIndex = (index + 1) % triggers.length;
    else if (event.key === 'ArrowUp') nextIndex = (index - 1 + triggers.length) % triggers.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = triggers.length - 1;

    if (nextIndex !== undefined) {
      event.preventDefault();
      triggers[nextIndex]?.focus();
    }
  };

  return (
    <div className={cn('w-accordion', className)} ref={rootRef}>
      {items.map((item) => (
        <Disclosure
          disabled={item.disabled}
          headingLevel={headingLevel}
          id={item.id}
          indicator={indicator}
          key={item.id}
          meta={item.meta}
          onOpenChange={(next) => setOpen(item.id, next)}
          onTriggerKeyDown={onKeyDown}
          open={openIds.includes(item.id)}
          summary={item.summary}
        >
          {item.content}
        </Disclosure>
      ))}
    </div>
  );
}
