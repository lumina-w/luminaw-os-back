import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Heading, Text, type HeadingLevel } from '@/components/atoms/text/text';

export interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  level?: HeadingLevel;
  className?: string;
}
/** Explains an empty result and optionally offers a next action. */
export function EmptyState({ title, description, action, level = 2, className }: EmptyStateProps) {
  return (
    <div className={cn('w-empty-state', className)}>
      <Heading level={level} variant="heading-sm">
        {title}
      </Heading>
      {description && (
        <Text as="div" tone="secondary" className="w-empty-state__description">
          {description}
        </Text>
      )}
      {action && <div>{action}</div>}
    </div>
  );
}
