import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface AppShellProps {
  /** Usually a `Sidebar`. Shown from the large breakpoint; below it the header's menu carries the routes. */
  sidebar?: ReactNode;
  /** Usually a `Navbar`, sticky at the top of the content column. */
  header?: ReactNode;
  /** Banners above the page: offline, new version, maintenance. */
  notices?: ReactNode;
  /** Usually `Breadcrumbs`. */
  breadcrumbs?: ReactNode;
  /** The page: a `ModulePage`, `DashboardPage`, `ListDetailPage` or any content. */
  children: ReactNode;
  /** Under the page, inside the content column. */
  footer?: ReactNode;
  className?: string;
}

/**
 * The frame of a signed-in app: optional sidebar, sticky header, notices, breadcrumbs, the page
 * and a footer. Only the page is required; the product chooses which other regions it shows.
 */
export function AppShell({
  sidebar,
  header,
  notices,
  breadcrumbs,
  children,
  footer,
  className,
}: AppShellProps) {
  return (
    <div className={cn('w-app-shell', className)}>
      {sidebar && <div className="w-app-shell__sidebar">{sidebar}</div>}
      <div className="w-app-shell__column">
        {header && <div className="w-app-shell__header">{header}</div>}
        <main className="w-app-shell__main">
          {notices && <div className="w-app-shell__notices">{notices}</div>}
          {breadcrumbs && <div className="w-app-shell__breadcrumbs">{breadcrumbs}</div>}
          {children}
        </main>
        {footer && <div className="w-app-shell__footer">{footer}</div>}
      </div>
    </div>
  );
}
