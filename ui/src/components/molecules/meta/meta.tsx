import { Fragment, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { IconName } from '@/icons/icon-data';
import { Icon } from '@/components/atoms/icon/icon';
import { Marker } from '@/components/atoms/marker/marker';
import { Text } from '@/components/atoms/text/text';

export interface MetaItem {
  /** Stable key for the item. */
  id: string;
  children: ReactNode;
  icon?: IconName;
}

export interface MetaProps {
  items: MetaItem[];
  className?: string;
}

/** Monospace metadata line (date, reading time, author) with diamond separators. */
export function Meta({ items, className }: MetaProps) {
  return (
    <Text variant="meta" tone="secondary" className={cn('w-meta', className)}>
      {items.map((item, position) => (
        <Fragment key={item.id}>
          {position > 0 && (
            <>
              {' '}
              <Marker />{' '}
            </>
          )}
          <span className="w-meta__item">
            {item.icon && <Icon name={item.icon} size="sm" />}
            {item.children}
          </span>
        </Fragment>
      ))}
    </Text>
  );
}
