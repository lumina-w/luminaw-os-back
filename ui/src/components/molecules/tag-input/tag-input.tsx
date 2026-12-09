'use client';

import { useId, useState, type KeyboardEvent } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { describedBy } from '@/lib/disabled';

export interface TagInputProps {
  value: readonly string[];
  onValueChange: (value: string[]) => void;
  /** Most tags allowed; the input locks when reached. */
  max?: number;
  /** Shown when the limit is reached ("Three at most"). */
  limitText?: string;
  /** Accessible name of each tag's remove button ("Remove finance"). */
  removeLabel: (tag: string) => string;
  /** Suggestions offered while typing. */
  suggestions?: readonly string[];
  placeholder?: string;
  id?: string;
  invalid?: boolean;
  'aria-describedby'?: string;
  'aria-label'?: string;
  className?: string;
}

/**
 * Free tags with an optional limit: Enter or a comma adds, Backspace on an empty field removes
 * the last one, duplicates are ignored. At the limit the field locks and says why.
 */
export function TagInput({
  value,
  onValueChange,
  max,
  limitText,
  removeLabel,
  suggestions = [],
  placeholder,
  id,
  invalid,
  className,
  ...aria
}: TagInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const listId = `${inputId}-suggestions`;
  const limitId = `${inputId}-limit`;
  const [draft, setDraft] = useState('');
  const full = max !== undefined && value.length >= max;

  function add(raw: string) {
    const tag = raw.trim();
    if (!tag || full) return;
    if (value.some((existing) => existing.toLocaleLowerCase() === tag.toLocaleLowerCase())) {
      setDraft('');
      return;
    }
    onValueChange([...value, tag]);
    setDraft('');
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      add(draft);
    } else if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      onValueChange(value.slice(0, -1));
    }
  }

  const open = suggestions.filter(
    (suggestion) =>
      !value.includes(suggestion) &&
      suggestion.toLocaleLowerCase().includes(draft.trim().toLocaleLowerCase()),
  );

  return (
    <div className={cn('w-tag-input', className)} data-invalid={invalid || undefined}>
      <ul className="w-tag-input__tags">
        {value.map((tag) => (
          <li key={tag} className="w-tag-input__tag">
            {tag}
            <button
              type="button"
              className="w-tag-input__remove"
              aria-label={removeLabel(tag)}
              onClick={() => onValueChange(value.filter((existing) => existing !== tag))}
            >
              <Icon name="x" size="sm" />
            </button>
          </li>
        ))}
        <li className="w-tag-input__field">
          <input
            id={inputId}
            className="w-tag-input__input"
            value={draft}
            placeholder={full ? undefined : placeholder}
            readOnly={full}
            aria-invalid={invalid || undefined}
            aria-label={aria['aria-label']}
            aria-describedby={describedBy(
              aria['aria-describedby'],
              full && limitText ? limitId : undefined,
            )}
            list={suggestions.length > 0 ? listId : undefined}
            onChange={(event) => setDraft(event.target.value.replace(',', ''))}
            onKeyDown={onKeyDown}
            onBlur={() => add(draft)}
          />
        </li>
      </ul>
      {suggestions.length > 0 && (
        <datalist id={listId}>
          {open.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
      )}
      {full && limitText && (
        <Text id={limitId} variant="caption" tone="secondary">
          {limitText}
        </Text>
      )}
    </div>
  );
}
