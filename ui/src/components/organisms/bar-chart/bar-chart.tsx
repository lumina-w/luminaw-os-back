import { cn } from '@/lib/cn';
import { tone, bounds, ChartFrame, HEIGHT, y, Grid } from '@/lib/chart';
import type { ChartBaseProps } from '@/lib/chart';

export interface BarChartProps extends ChartBaseProps {
  /** Stacks the series in one bar per category instead of side by side. */
  stacked?: boolean;
}

/** Amounts per category: income against expenses, deals per stage. */
export function BarChart(props: BarChartProps) {
  const { categories, series, stacked = false } = props;
  const { min, max } = bounds(series, stacked);
  const slot = 100 / categories.length;
  const inner = slot * 0.7;
  const width = stacked ? inner : inner / Math.max(series.length, 1);
  return (
    <ChartFrame {...props} min={min} max={max}>
      <svg viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" className="w-chart__svg">
        <Grid min={min} max={max} />
        {categories.map((category, i) => {
          let base = 0;
          return (
            <g key={category}>
              {series.map((s, index) => {
                const value = s.values[i] ?? 0;
                const start = stacked ? base : 0;
                const end = start + value;
                if (stacked) base = end;
                const top = y(Math.max(start, end), min, max);
                const bottom = y(Math.min(start, end), min, max);
                const left = i * slot + (slot - inner) / 2 + (stacked ? 0 : index * width);
                return (
                  <rect
                    key={s.id}
                    className={cn('w-chart__bar', `w-chart--tone-${tone(s, index)}`)}
                    x={left}
                    y={top}
                    width={width}
                    height={Math.max(bottom - top, 0)}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
    </ChartFrame>
  );
}
