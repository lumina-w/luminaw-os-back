'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import type { DisabledState } from '@/lib/disabled';
import { useDisabledHint } from '@/components/atoms/form/form';
import { Icon } from '@/components/atoms/icon/icon';
import { DisabledReason, Tooltip } from '@/components/atoms/tooltip/tooltip';

/** A disabled option explains its reason in a tooltip. */
export type SelectOption = DisabledState & {
  value: string;
  label: string;
};

export type SelectProps = DisabledState & {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Text shown until a value is chosen. */
  placeholder?: string;
  /** Localized text shown in the open menu when no option can be selected. */
  emptyText: string;
  /** Submits the value with a form through a hidden input. */
  name?: string;
  /** Lets a `<Label htmlFor>` name the control. */
  id?: string;
  /** Announces that a selection is required; validate the value when the form is submitted. */
  required?: boolean;
  invalid?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  className?: string;
};

/**
 * Styled single select (ARIA select-only combobox): the list opens and closes with a fade and
 * slide, keeps the brand look in every browser and works with arrows, Home, End, Enter,
 * Space, Escape and Tab.
 */
export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  emptyText,
  name,
  id,
  required,
  invalid,
  disabled,
  disabledReason,
  className,
  ...aria
}: SelectProps) {
  const hint = useDisabledHint(disabled, disabledReason, aria['aria-describedby']);
  const autoId = useId();
  const controlId = id ?? `${autoId}-control`;
  const listId = `${autoId}-list`;
  const [internal, setInternal] = useState(defaultValue);
  const current = value !== undefined ? value : internal;
  const selectedIndex = options.findIndex((option) => option.value === current);
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef({ text: '', time: 0 });

  const enabled = options.flatMap((option, index) => (option.disabled ? [] : [index]));

  const openList = () => {
    const rect = root.current?.getBoundingClientRect();
    setAbove(rect !== undefined && window.innerHeight - rect.bottom < 240 && rect.top > 240);
    setActive(selectedIndex >= 0 ? selectedIndex : (enabled[0] ?? -1));
    setOpen(true);
  };

  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    if (value === undefined) setInternal(option.value);
    onValueChange?.(option.value);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  useEffect(() => {
    if (open && active >= 0) {
      list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [open, active]);

  const move = (step: 1 | -1) => {
    if (options.length) setActive(Math.min(options.length - 1, Math.max(0, active + step)));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key.length === 1 &&
      event.key !== ' ' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      const now = Date.now();
      const text = now - search.current.time > 500 ? event.key : search.current.text + event.key;
      search.current = { text, time: now };
      const match = enabled.find((index) =>
        options[index]?.label.toLocaleLowerCase().startsWith(text.toLocaleLowerCase()),
      );
      if (!open) openList();
      if (match !== undefined) setActive(match);
      return;
    }
    if (!open) {
      if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        openList();
        setActive(event.key === 'Home' ? (enabled[0] ?? -1) : (enabled[enabled.length - 1] ?? -1));
        return;
      }
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        openList();
      }
      return;
    }
    const keys: Record<string, () => void> = {
      ArrowDown: () => move(1),
      ArrowUp: () => move(-1),
      Home: () => setActive(enabled[0] ?? -1),
      End: () => setActive(enabled[enabled.length - 1] ?? -1),
      Enter: () => choose(active),
      ' ': () => choose(active),
      Escape: () => setOpen(false),
    };
    if (event.key === 'Tab') {
      setOpen(false);
      return;
    }
    const action = keys[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  };

  const selected = options[selectedIndex];

  return (
    <DisabledReason block persistent id={hint.hint} reason={disabledReason}>
      <div className={cn('w-select', className)} ref={root}>
        <button
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          aria-controls={listId}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-invalid={invalid || undefined}
          aria-required={required || undefined}
          className={cn(
            'w-input',
            'w-select__button',
            !selected && 'w-select__button--placeholder',
          )}
          disabled={disabled}
          id={controlId}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={onKeyDown}
          role="combobox"
          type="button"
          {...aria}
          aria-describedby={hint.describedBy}
        >
          <span className="w-select__value">{selected ? selected.label : placeholder}</span>
          <Icon className="w-select__caret" name="caret-down" size="sm" />
        </button>
        <div
          className={cn('w-select__list', above && 'w-select__list--above')}
          data-open={open || undefined}
          id={listId}
          // Keeps focus on the combobox when an option is clicked.
          onMouseDown={(event) => event.preventDefault()}
          ref={list}
          role="listbox"
          tabIndex={-1}
        >
          {options.map((option, index) => {
            const reasonId =
              option.disabled && option.disabledReason ? `${listId}-${index}-reason` : undefined;
            const element = (
              // Keyboard focus stays on the combobox; options are reached through aria-activedescendant.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <div
                aria-describedby={reasonId}
                aria-disabled={option.disabled || undefined}
                aria-selected={index === selectedIndex}
                className={cn('w-select__option', index === active && 'w-select__option--active')}
                id={`${listId}-${index}`}
                onClick={() => choose(index)}
                onMouseEnter={() => setActive(index)}
                role="option"
                tabIndex={-1}
              >
                {option.label}
                {index === selectedIndex && (
                  <Icon className="w-select__check" name="check" size="sm" />
                )}
              </div>
            );
            return reasonId ? (
              <Tooltip
                key={option.value}
                id={reasonId}
                content={option.disabledReason}
                strategy="fixed"
                visible={open && active === index}
                className="w-option-tooltip"
              >
                {element}
              </Tooltip>
            ) : (
              <span className="w-option-tooltip" key={option.value}>
                {element}
              </span>
            );
          })}
          {enabled.length === 0 && (
            <div
              aria-disabled="true"
              aria-selected={false}
              className="w-select__empty"
              role="option"
            >
              {emptyText}
            </div>
          )}
        </div>
        {name && <input disabled={disabled} name={name} type="hidden" value={current ?? ''} />}
      </div>
    </DisabledReason>
  );
}
