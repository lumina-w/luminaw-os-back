'use client';

import type { ReactNode } from 'react';
import type { IconName } from '@/icons/icon-data';
import { Icon } from '@/components/atoms/icon/icon';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface NotificationItem {
  id: string;
  title: ReactNode;
  body?: ReactNode;
  time: ReactNode;
  dateTime?: string;
  unread?: boolean;
  urgent?: boolean;
  icon?: IconName;
  /** Where the notification leads. */
  href?: string;
}

export interface NotificationListProps {
  /** Names the list ("Notifications"). */
  label: string;
  items: readonly NotificationItem[];
  /** Runs when a notification is opened. */
  onOpen?: (id: string) => void;
  /** Read by screen readers on unread items ("Unread"). */
  unreadLabel: string;
  urgentLabel?: string;
  /** Shown when there are none: an EmptyState. */
  empty?: ReactNode;
  className?: string;
}

/** What waits on a person, unread first in weight, each leading to where it happened. */
export function NotificationList({
  label,
  items,
  onOpen,
  unreadLabel,
  urgentLabel,
  empty,
  className,
}: NotificationListProps) {
  if (items.length === 0 && empty) return <>{empty}</>;
  return (
    <ul aria-label={label} className={cn('w-notification-list', className)}>
      {items.map((item) => {
        const content = (
          <>
            <span className="w-notification-list__icon" aria-hidden="true">
              <Icon name={item.icon ?? 'bell'} size="sm" />
            </span>
            <span className="w-notification-list__text">
              <Text as="span" variant="label-md" className="w-notification-list__title">
                {item.unread && <span className="w-sr-only">{unreadLabel}: </span>}
                {item.urgent && urgentLabel && <span className="w-sr-only">{urgentLabel}: </span>}
                {item.title}
              </Text>
              {item.body && (
                <Text as="span" variant="body-sm" tone="secondary">
                  {item.body}
                </Text>
              )}
              <time className="w-text--caption w-tone--secondary" dateTime={item.dateTime}>
                {item.time}
              </time>
            </span>
            {item.unread && <span className="w-notification-list__dot" aria-hidden="true" />}
          </>
        );
        return (
          <li
            key={item.id}
            className={cn(
              'w-notification-list__item',
              item.unread && 'w-notification-list__item--unread',
              item.urgent && 'w-notification-list__item--urgent',
            )}
          >
            {item.href ? (
              <a
                className="w-notification-list__action"
                href={item.href}
                onClick={() => onOpen?.(item.id)}
              >
                {content}
              </a>
            ) : (
              <button
                type="button"
                className="w-notification-list__action"
                onClick={() => onOpen?.(item.id)}
              >
                {content}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
