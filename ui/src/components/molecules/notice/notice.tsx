import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Text } from '@/components/atoms/text/text';

export type NoticeTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

export interface NoticeProps {
  children: ReactNode;
  tone?: NoticeTone;
  /** Short state heading ("Draft saved", "Payment pending"). */
  title?: ReactNode;
  className?: string;
}

/**
 * Inline message inside the page flow: form outcome, editorial callout, legal note.
 * A danger notice is announced when it appears.
 */
export function Notice({ children, tone = 'success', title, className }: NoticeProps) {
  return (
    <div
      className={cn('w-notice', `w-notice--${tone}`, className)}
      role={tone === 'danger' ? 'alert' : undefined}
    >
      {title && (
        <Text variant="label-md" className="w-notice__title">
          {title}
        </Text>
      )}
      <div className="w-notice__body">{children}</div>
    </div>
  );
}
