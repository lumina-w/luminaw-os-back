import { Card } from '@/components/molecules/card/card';
import { Stat, type StatProps } from '@/components/molecules/stat/stat';
import { cn } from '@/lib/cn';

export interface StatGridItem extends StatProps {
  /** Stable key; defaults to the position. */
  id?: string;
}

export interface StatGridProps {
  /** The figures, in the order shown. */
  items: readonly StatGridItem[];
  /** Puts each figure in a bordered card (dashboards); off for figures inside a header. */
  framed?: boolean;
  /** Names the group for screen readers ("This month"). */
  label?: string;
  className?: string;
}

/**
 * Figures in equal columns that wrap: one on phones, two from the small breakpoint and up to
 * four on wide screens, so a dashboard shows any number of KPIs without its own grid.
 */
export function StatGrid({ items, framed = true, label, className }: StatGridProps) {
  return (
    <div
      className={cn('w-stat-grid', framed && 'w-stat-grid--framed', className)}
      role={label ? 'group' : undefined}
      aria-label={label}
    >
      {items.map(({ id, ...stat }, index) =>
        framed ? (
          <Card key={id ?? index} as="div">
            <Stat {...stat} />
          </Card>
        ) : (
          <Stat key={id ?? index} {...stat} />
        ),
      )}
    </div>
  );
}
