'use client';

import { useEffect, useState } from 'react';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface TableOfContentsItem {
  /** Id of the heading in the page. */
  id: string;
  label: string;
  /** 2 for a section, 3 for a subsection. */
  level?: 2 | 3;
}

export interface TableOfContentsProps {
  /** Names the navigation ("Contents"). */
  label: string;
  items: readonly TableOfContentsItem[];
  /** Controls the current section; without it the component follows the scroll. */
  activeId?: string;
  className?: string;
}

/**
 * Links to the headings of an article. It marks the heading in view with `aria-current`,
 * following the scroll unless `activeId` is given.
 */
export function TableOfContents({ label, items, activeId, className }: TableOfContentsProps) {
  const [seen, setSeen] = useState<string | undefined>(items[0]?.id);
  const current = activeId ?? seen;
  const ids = items.map((item) => item.id).join(' ');

  useEffect(() => {
    if (activeId !== undefined || typeof IntersectionObserver === 'undefined') return undefined;
    const headings = ids
      .split(' ')
      .map((id) => document.getElementById(id))
      .filter((node): node is HTMLElement => node !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setSeen(visible[0].target.id);
      },
      { rootMargin: '0px 0px -70% 0px' },
    );
    headings.forEach((heading) => observer.observe(heading));
    return () => observer.disconnect();
  }, [activeId, ids]);

  return (
    <nav aria-label={label} className={cn('w-toc', className)}>
      <Text as="div" variant="label-sm" tone="secondary" className="w-toc__title">
        {label}
      </Text>
      <ol className="w-toc__list">
        {items.map((item) => (
          <li key={item.id} className={cn('w-toc__item', item.level === 3 && 'w-toc__item--sub')}>
            <a
              className="w-toc__link"
              href={`#${item.id}`}
              aria-current={item.id === current ? 'location' : undefined}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
