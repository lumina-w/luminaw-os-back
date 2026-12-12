'use client';

import {
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type Ref,
} from 'react';
import { cn } from '@/lib/cn';
import type { DisabledState } from '@/lib/disabled';
import { useDisabledHint } from '@/components/atoms/form/form';
import { Icon } from '@/components/atoms/icon/icon';
import { IconButton } from '@/components/atoms/button/button';
import { Kbd } from '@/components/atoms/kbd/kbd';
import { DisabledReason } from '@/components/atoms/tooltip/tooltip';

export type SearchFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'disabled' | 'value' | 'defaultValue'
> &
  DisabledState & {
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    /** Runs when the user presses Enter in the field (outside IME composition). */
    onSearch?: (value: string) => void;
    /** Runs when the clear button or Escape empties the field. */
    onClear?: () => void;
    /** Accessible name for the clear button (default: "Clear search"). */
    clearLabel?: string;
    /** Optional keyboard shortcut hint shown while the field is empty (e.g. "/" or "⌘K"). */
    shortcut?: string;
    /** Error state; also set `aria-describedby` to the ErrorText id. */
    invalid?: boolean;
    ref?: Ref<HTMLInputElement>;
  };

/**
 * Search input with a leading magnifying glass, optional shortcut hint while empty, and a clear
 * button that empties the field and returns focus. Works standalone or inside `Field`.
 */
export function SearchField({
  value,
  defaultValue,
  onChange,
  onValueChange,
  onSearch,
  onClear,
  onKeyDown,
  clearLabel = 'Clear search',
  shortcut,
  invalid,
  disabled,
  disabledReason,
  readOnly,
  className,
  ref,
  ...props
}: SearchFieldProps) {
  const internalRef = useRef<HTMLInputElement>(null);
  const [internal, setInternal] = useState(defaultValue ?? '');
  const isControlled = value !== undefined;
  const current = isControlled ? value : internal;
  const hint = useDisabledHint(disabled, disabledReason, props['aria-describedby']);
  const canClear = current.length > 0 && !disabled && !readOnly;

  const setInputRef = (node: HTMLInputElement | null) => {
    internalRef.current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      ref.current = node;
    }
  };

  const clear = () => {
    if (!isControlled) {
      setInternal('');
    }
    onValueChange?.('');
    onClear?.();
    internalRef.current?.focus();
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    if (!isControlled) {
      setInternal(next);
    }
    onChange?.(event);
    onValueChange?.(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === 'Escape' && canClear) {
      event.preventDefault();
      clear();
    } else if (event.key === 'Enter' && !event.nativeEvent.isComposing && onSearch) {
      onSearch(current);
    }
  };

  return (
    <DisabledReason block id={hint.hint} reason={disabledReason}>
      <div
        className={cn('w-search', className)}
        data-disabled={disabled ? 'true' : undefined}
        data-invalid={invalid ? 'true' : undefined}
        data-readonly={readOnly ? 'true' : undefined}
      >
        <Icon className="w-search__icon" name="magnifying-glass" size="md" />
        <input
          {...props}
          aria-describedby={hint.describedBy}
          aria-invalid={invalid || undefined}
          className="w-search__input"
          disabled={disabled}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          readOnly={readOnly}
          ref={setInputRef}
          type="search"
          value={current}
        />
        {canClear ? (
          <IconButton
            label={clearLabel}
            icon="x"
            size="md"
            className="w-search__clear"
            onClick={clear}
          />
        ) : (
          shortcut && (
            <span aria-hidden="true" className="w-search__shortcut">
              <Kbd>{shortcut}</Kbd>
            </span>
          )
        )}
      </div>
    </DisabledReason>
  );
}
