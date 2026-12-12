import type { ReactNode } from 'react';
import { Heading, Text, type HeadingLevel } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface RecordListItem {
  id: string;
  title: ReactNode;
  /** Makes the title a link to the record. */
  href?: string;
  description?: ReactNode;
  /** An Avatar, icon or thumbnail before the text. */
  media?: ReactNode;
  /** Badges or a status next to the title. */
  badges?: ReactNode;
  /** A Meta line or dates under the description. */
  meta?: ReactNode;
  /** Buttons or a DropdownMenu at the end. */
  actions?: ReactNode;
}

export interface RecordListProps {
  /** Names the list ("Proposals"). */
  label: string;
  items: readonly RecordListItem[];
  /** Heading level of each record title. */
  level?: HeadingLevel;
  /** Shown instead of the list when there are no items: an EmptyState. */
  empty?: ReactNode;
  /** `cards` frames each record; `rows` separates them with lines. */
  variant?: 'rows' | 'cards';
  className?: string;
}

/** A list of records: title, optional media, badges, description, meta and actions. */
export function RecordList({
  label,
  items,
  level = 3,
  empty,
  variant = 'rows',
  className,
}: RecordListProps) {
  if (items.length === 0 && empty) return <>{empty}</>;
  return (
    <ul aria-label={label} className={cn('w-record-list', `w-record-list--${variant}`, className)}>
      {items.map((item) => (
        <li key={item.id} className="w-record-list__item">
          {item.media && <div className="w-record-list__media">{item.media}</div>}
          <div className="w-record-list__text">
            <div className="w-record-list__title">
              <Heading level={level} variant="heading-xs">
                {item.href ? (
                  <a className="w-record-list__link" href={item.href}>
                    {item.title}
                  </a>
                ) : (
                  item.title
                )}
              </Heading>
              {item.badges}
            </div>
            {item.description && (
              <Text variant="body-sm" tone="secondary">
                {item.description}
              </Text>
            )}
            {item.meta && <div className="w-record-list__meta">{item.meta}</div>}
          </div>
          {item.actions && <div className="w-record-list__actions">{item.actions}</div>}
        </li>
      ))}
    </ul>
  );
}
