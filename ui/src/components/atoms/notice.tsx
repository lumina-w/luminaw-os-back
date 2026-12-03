import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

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
export function Notice({ children, tone = 'info', title, className }: NoticeProps) {
  return (
    <div
      className={cn('w-notice', `w-notice--${tone}`, className)}
      role={tone === 'danger' ? 'alert' : undefined}
    >
      {title && <p className="w-notice__title">{title}</p>}
      <div className="w-notice__body">{children}</div>
    </div>
  );
}
