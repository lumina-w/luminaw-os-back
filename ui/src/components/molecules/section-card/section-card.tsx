import type { ReactNode } from 'react';
import { Heading, Text, type HeadingLevel } from '@/components/atoms/text/text';
import { Card } from '@/components/molecules/card/card';
import { cn } from '@/lib/cn';

export interface SectionCardProps {
  title: ReactNode;
  description?: ReactNode;
  /** A badge or count next to the title. */
  badge?: ReactNode;
  /** Buttons for the section, on the right of the header. */
  actions?: ReactNode;
  level?: HeadingLevel;
  children: ReactNode;
  className?: string;
}

/** A titled section on a card: dashboard panels, settings groups, detail blocks. */
export function SectionCard({
  title,
  description,
  badge,
  actions,
  level = 2,
  children,
  className,
}: SectionCardProps) {
  return (
    <Card as="section" className={cn('w-section-card', className)}>
      <div className="w-section-card__header">
        <div className="w-section-card__title">
          <Heading level={level} variant="heading-xs">
            {title}
          </Heading>
          {badge}
        </div>
        {actions && <div className="w-section-card__actions">{actions}</div>}
        {description && (
          <Text variant="body-sm" tone="secondary" className="w-section-card__description">
            {description}
          </Text>
        )}
      </div>
      <div className="w-section-card__body">{children}</div>
    </Card>
  );
}
