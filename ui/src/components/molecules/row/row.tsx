import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Text } from '@/components/atoms/text/text';

export interface RowProps {
  label: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}
/** A labelled row with content and optional independent actions. */
export function Row({ label, children, actions, className }: RowProps) {
  return (
    <div className={cn('w-row', className)}>
      <div className="w-row__main">
        <Text as="div" tone="secondary" className="w-row__label">
          {label}
        </Text>
        <div>{children}</div>
      </div>
      {actions && <div className="w-row__actions">{actions}</div>}
    </div>
  );
}
