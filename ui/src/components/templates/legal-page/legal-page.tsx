import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface LegalPageProps {
  /** Usually a `PageHeader` with the last update date in `meta`. */
  header: ReactNode;
  /** The text, set in one reading column. */
  children: ReactNode;
  /** Under the text: contact for questions, related documents. */
  footer?: ReactNode;
  className?: string;
}

/** Terms, privacy and other long documents: a header and one reading column. */
export function LegalPage({ header, children, footer, className }: LegalPageProps) {
  return (
    <div className={cn('w-page', 'w-legal-page', className)}>
      {header}
      <div className="w-legal-page__body">{children}</div>
      {footer && <div className="w-legal-page__footer">{footer}</div>}
    </div>
  );
}
