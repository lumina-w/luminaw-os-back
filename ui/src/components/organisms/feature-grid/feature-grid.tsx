import type { ReactNode } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Heading, Text } from '@/components/atoms/text/text';
import { SectionHeader } from '@/components/molecules/section-header/section-header';
import type { IconName } from '@/icons/icon-data';
import { cn } from '@/lib/cn';

export interface FeatureGridItem {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: IconName;
  /** Links the title (a service detail page). */
  href?: string;
  /** Price, duration or tags under the description. */
  meta?: ReactNode;
  /** Bullet points (deliverables, what is included). */
  points?: readonly ReactNode[];
  action?: ReactNode;
}

export interface FeatureGridProps {
  items: readonly FeatureGridItem[];
  title?: ReactNode;
  eyebrow?: ReactNode;
  intro?: ReactNode;
  /** Numbers the section, as the other numbered sections of the page. */
  index?: number;
  /** Columns from `lg` (default 3); two below it, one on phones. */
  columns?: 2 | 3 | 4;
  /** `cards` draws each item on a surface; `plain` leaves it on the page. */
  variant?: 'plain' | 'cards';
  /** `danger` marks pains (a problem section), `success` gains. */
  tone?: 'accent' | 'danger' | 'success';
  className?: string;
}

/**
 * Items in a grid with an icon, title, copy and optional points: services, benefits, the
 * problem and the solution of a landing page, why us.
 */
export function FeatureGrid({
  items,
  title,
  eyebrow,
  intro,
  index,
  columns = 3,
  variant = 'plain',
  tone = 'accent',
  className,
}: FeatureGridProps) {
  return (
    <section
      className={cn(
        'w-feature-grid',
        `w-feature-grid--${variant}`,
        `w-feature-grid--${tone}`,
        className,
      )}
    >
      {title != null ? (
        <SectionHeader title={title} label={eyebrow} intro={intro} index={index} />
      ) : undefined}
      <ul className={cn('w-feature-grid__list', `w-feature-grid__list--${columns}`)}>
        {items.map((item) => (
          <li key={item.id} className="w-feature-grid__item">
            {item.icon != null ? (
              <span className="w-feature-grid__icon" aria-hidden="true">
                <Icon name={item.icon} />
              </span>
            ) : undefined}
            <Heading level={title != null ? 3 : 2} variant="heading-sm">
              {item.href != null ? (
                <a className="w-feature-grid__link" href={item.href}>
                  {item.title}
                </a>
              ) : (
                item.title
              )}
            </Heading>
            {item.description != null ? (
              <Text as="div" tone="secondary">
                {item.description}
              </Text>
            ) : undefined}
            {item.points != null && item.points.length > 0 ? (
              <ul className="w-check-list">
                {item.points.map((point, position) => (
                  <li key={position} className="w-check-list__item">
                    <Icon name="check" size="sm" className="w-check-list__icon" />
                    <Text as="span" variant="body-sm">
                      {point}
                    </Text>
                  </li>
                ))}
              </ul>
            ) : undefined}
            {item.meta != null ? (
              <div className="w-feature-grid__meta">{item.meta}</div>
            ) : undefined}
            {item.action != null ? (
              <div className="w-feature-grid__action">{item.action}</div>
            ) : undefined}
          </li>
        ))}
      </ul>
    </section>
  );
}
