import type { ReactNode } from 'react';
import type { IconName } from '@/icons/icon-data';
import { Icon } from '@/components/atoms/icon/icon';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type TimelineTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface TimelineItem {
  id: string;
  title: ReactNode;
  /** Shown time ("Today, 10:00"). */
  time: ReactNode;
  /** Machine-readable time for `<time datetime>`. */
  dateTime?: string;
  description?: ReactNode;
  /** Who acted: an Avatar or a name. */
  actor?: ReactNode;
  icon?: IconName;
  tone?: TimelineTone;
}

export interface TimelineProps {
  /** Names the list ("Incident history"). */
  label: string;
  items: readonly TimelineItem[];
  className?: string;
}

/** Events in order: incidents, audit, activity, follow-ups. Each marker takes its tone. */
export function Timeline({ label, items, className }: TimelineProps) {
  return (
    <ol aria-label={label} className={cn('w-timeline', className)}>
      {items.map((item) => (
        <li
          key={item.id}
          className={cn('w-timeline__item', `w-timeline__item--${item.tone ?? 'neutral'}`)}
        >
          <span className="w-timeline__marker" aria-hidden="true">
            {item.icon && <Icon name={item.icon} size="sm" />}
          </span>
          <div className="w-timeline__body">
            <div className="w-timeline__head">
              <Text as="span" variant="label-md">
                {item.title}
              </Text>
              <time className="w-text--caption w-tone--secondary" dateTime={item.dateTime}>
                {item.time}
              </time>
            </div>
            {item.actor && <div className="w-timeline__actor">{item.actor}</div>}
            {item.description && (
              <Text variant="body-sm" tone="secondary">
                {item.description}
              </Text>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
