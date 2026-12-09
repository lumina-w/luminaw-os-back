import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface CohortRow {
  label: string;
  /** Accounts in the cohort ("24 accounts"). */
  size?: ReactNode;
  /** Share retained per period, 0 to 1; null where the period has not happened. */
  values: readonly (number | null)[];
}

export interface CohortGridProps {
  label: string;
  /** Header of the cohort column ("Cohort"). */
  cohortLabel: string;
  /** Header of the size column ("Accounts"). */
  sizeLabel?: string;
  /** One header per period ("Month 0", "Month 1"). */
  periods: readonly string[];
  rows: readonly CohortRow[];
  formatValue?: (value: number) => string;
  className?: string;
}

/** Retention by cohort: each cell tinted by how much of the cohort remains. */
export function CohortGrid({
  label,
  cohortLabel,
  sizeLabel,
  periods,
  rows,
  formatValue = (value) => `${Math.round(value * 100)}%`,
  className,
}: CohortGridProps) {
  return (
    <div className={cn('w-cohort-grid', className)}>
      <table className="w-cohort-grid__table">
        <caption className="w-cohort-grid__caption w-text--heading-xs">{label}</caption>
        <thead>
          <tr>
            <th scope="col">{cohortLabel}</th>
            {sizeLabel && <th scope="col">{sizeLabel}</th>}
            {periods.map((period) => (
              <th key={period} scope="col">
                {period}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {sizeLabel && <td>{row.size}</td>}
              {periods.map((period, index) => {
                const value = row.values[index];
                return value === null || value === undefined ? (
                  <td key={period} className="w-cohort-grid__cell w-cohort-grid__cell--none" />
                ) : (
                  <td
                    key={period}
                    className="w-cohort-grid__cell"
                    style={
                      {
                        '--level': `${Math.round(Math.min(Math.max(value, 0), 1) * 100)}%`,
                      } as CSSProperties
                    }
                  >
                    {formatValue(value)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
