'use client';

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from 'react';
import { cn } from '@/lib/cn';
import type { IconName } from '@/icons/icon-data';
import { IconButton } from '@/components/atoms/button/button';
import { Badge } from '@/components/atoms/badge/badge';
import { Icon } from '@/components/atoms/icon/icon';
import { SearchField } from '@/components/molecules/search-field/search-field';
import { EmptyState } from '@/components/molecules/empty-state/empty-state';

export interface ModuleSearchItem {
  id: string;
  label: string;
  /** Destination; rendered as a link so the product's router can intercept the click. */
  href?: string;
  /** Action instead of a destination (open the profile, start a tour). */
  onSelect?: () => void;
  /** Kind of destination shown as a badge ("Module", "Section"). */
  category?: string;
  /** Extra words that also match: synonyms, old names, the other language. */
  keywords?: string;
  icon?: IconName;
  /** Listed while the query is empty. When no item is primary, every item is listed. */
  primary?: boolean;
}

export interface ModuleSearchProps {
  items: ModuleSearchItem[];
  /** Name of the trigger and the dialog ("Search the app"). */
  label: string;
  placeholder: string;
  /** Name of the results list. */
  resultsLabel: string;
  /** Empty-result heading; receives the trimmed query. */
  emptyTitle: (query: string) => string;
  emptyDescription?: string;
  clearLabel?: string;
  /** Ctrl+K (⌘K on Apple devices) opens and closes the search. Default true. */
  shortcut?: boolean;
  className?: string;
}

const subscribeNever = () => () => {};
const appleShortcut = () => (/Mac|iPhone|iPad/i.test(navigator.platform) ? '⌘K' : 'Ctrl K');

function normalize(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

/**
 * App-wide search: an icon button (and Ctrl+K) opens a modal that filters the product's modules,
 * sections and actions as the user types. Arrows move, Enter opens the highlighted result,
 * Escape clears the query and then closes. Accents and case are ignored.
 */
export function ModuleSearch({
  items,
  label,
  placeholder,
  resultsLabel,
  emptyTitle,
  emptyDescription,
  clearLabel,
  shortcut = true,
  className,
}: ModuleSearchProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const options = useRef<(HTMLElement | null)[]>([]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const shortcutLabel = useSyncExternalStore(subscribeNever, appleShortcut, () => 'Ctrl K');

  const results = useMemo(() => {
    const q = normalize(query);
    if (!q) {
      const primary = items.filter((item) => item.primary);
      return primary.length ? primary : items;
    }
    return items.filter((item) =>
      normalize(`${item.label} ${item.category ?? ''} ${item.keywords ?? ''}`).includes(q),
    );
  }, [items, query]);

  const show = () => {
    setQuery('');
    setActive(0);
    setOpen(true);
  };

  useEffect(() => {
    if (!shortcut) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setQuery('');
        setActive(0);
        setOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcut]);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) {
      node.showModal();
      input.current?.focus();
    }
    if (!open && node.open) node.close();
  }, [open]);

  useEffect(() => {
    options.current[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [active]);

  const pick = (item: ModuleSearchItem) => {
    setOpen(false);
    item.onSelect?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const count = results.length;
    if (event.key === 'ArrowDown' && count) {
      event.preventDefault();
      setActive((index) => (index + 1) % count);
    } else if (event.key === 'ArrowUp' && count) {
      event.preventDefault();
      setActive((index) => (index - 1 + count) % count);
    } else if (event.key === 'Enter' && results[active]) {
      event.preventDefault();
      options.current[active]?.click();
    }
  };

  const listId = `${id}-results`;
  const optionId = (index: number) => `${id}-option-${index}`;

  return (
    <div className={cn('w-module-search', className)}>
      <IconButton
        aria-haspopup="dialog"
        className="w-module-search__trigger"
        icon="magnifying-glass"
        label={label}
        onClick={show}
      />
      <dialog
        aria-label={label}
        className="w-module-search__dialog"
        onCancel={(event) => {
          event.preventDefault();
          setOpen(false);
        }}
        ref={dialog}
      >
        <div className="w-module-search__field">
          <SearchField
            aria-activedescendant={results.length ? optionId(active) : undefined}
            aria-autocomplete="list"
            aria-controls={listId}
            aria-expanded={results.length > 0}
            aria-label={placeholder}
            clearLabel={clearLabel}
            onKeyDown={onKeyDown}
            onValueChange={(value) => {
              setQuery(value);
              setActive(0);
            }}
            placeholder={placeholder}
            ref={input}
            role="combobox"
            shortcut={shortcut ? shortcutLabel : undefined}
            value={query}
          />
        </div>
        <div className="w-module-search__body">
          {results.length === 0 ? (
            <EmptyState title={emptyTitle(query.trim())} description={emptyDescription} level={3} />
          ) : (
            <div
              aria-label={resultsLabel}
              className="w-module-search__list"
              id={listId}
              role="listbox"
            >
              {results.map((item, index) => {
                const common = {
                  'aria-selected': index === active,
                  className: 'w-module-search__option',
                  id: optionId(index),
                  onMouseEnter: () => setActive(index),
                  ref: (node: HTMLElement | null) => {
                    options.current[index] = node;
                  },
                  role: 'option',
                  tabIndex: -1,
                } as const;
                const content = (
                  <>
                    <span className="w-module-search__label">
                      {item.icon && <Icon name={item.icon} size="sm" />}
                      <span>{item.label}</span>
                    </span>
                    {item.category && <Badge variant="subtle">{item.category}</Badge>}
                  </>
                );
                return (
                  <div key={item.id} role="presentation">
                    {item.href ? (
                      <a {...common} href={item.href} onClick={() => pick(item)}>
                        {content}
                      </a>
                    ) : (
                      <button {...common} onClick={() => pick(item)} type="button">
                        {content}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
