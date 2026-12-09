import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface ModulePageProps {
  /** Usually a `PageHeader` with the module title and its actions. */
  header?: ReactNode;
  /** Notices about the module: a sync error, a pending approval. */
  notices?: ReactNode;
  /** Usually `Tabs` (or `ResponsiveTabs`) whose panels are the module's sections. */
  children: ReactNode;
  /** Links under the module: help articles, related modules. */
  footer?: ReactNode;
  className?: string;
}

/** One module of an app: header, notices, its sections and a footer, all but the sections optional. */
export function ModulePage({ header, notices, children, footer, className }: ModulePageProps) {
  return (
    <div className={cn('w-page', 'w-module-page', className)}>
      {header}
      {notices && <div className="w-page__notices">{notices}</div>}
      <div className="w-page__body">{children}</div>
      {footer && <div className="w-page__footer">{footer}</div>}
    </div>
  );
}
