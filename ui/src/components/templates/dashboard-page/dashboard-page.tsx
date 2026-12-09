import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface DashboardPageProps {
  /** Usually a `PageHeader`. */
  header?: ReactNode;
  /** Usually a `StatGrid` with the KPIs. */
  stats?: ReactNode;
  /** The panels (`SectionCard`s), in the order the product chooses. */
  children?: ReactNode;
  /** `1` stacks the panels; `2` sets them in two columns from the large breakpoint. */
  columns?: 1 | 2;
  className?: string;
}

/** A dashboard: header, KPIs and panels. Every region is optional; the product picks and orders them. */
export function DashboardPage({
  header,
  stats,
  children,
  columns = 2,
  className,
}: DashboardPageProps) {
  return (
    <div className={cn('w-page', 'w-dashboard-page', className)}>
      {header}
      {stats && <div className="w-dashboard-page__stats">{stats}</div>}
      {children && (
        <div className={cn('w-dashboard-page__panels', `w-dashboard-page__panels--${columns}`)}>
          {children}
        </div>
      )}
    </div>
  );
}
