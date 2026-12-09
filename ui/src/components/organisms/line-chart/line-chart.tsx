import { tone, bounds, ChartFrame, HEIGHT, x, y, Grid } from '@/lib/chart';
import type { ChartBaseProps } from '@/lib/chart';

export interface LineChartProps extends ChartBaseProps {
  /** Fills the area under a single series. */
  area?: boolean;
}

/** Values over time: trends, cash flow, velocity. A hidden table carries the data. */
export function LineChart(props: LineChartProps) {
  const { categories, series, area = false } = props;
  const { min, max } = bounds(series);
  return (
    <ChartFrame {...props} min={min} max={max}>
      <svg viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" className="w-chart__svg">
        <Grid min={min} max={max} />
        {series.map((s, index) => {
          const points = s.values.map(
            (value, i) => `${x(i, categories.length)},${y(value, min, max)}`,
          );
          const first = x(0, categories.length);
          const last = x(s.values.length - 1, categories.length);
          return (
            <g key={s.id} className={`w-chart--tone-${tone(s, index)}`}>
              {area && series.length === 1 && (
                <polygon
                  className="w-chart__area"
                  points={`${first},${y(Math.max(min, 0), min, max)} ${points.join(' ')} ${last},${y(Math.max(min, 0), min, max)}`}
                />
              )}
              <polyline
                className="w-chart__line"
                points={points.join(' ')}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}
      </svg>
    </ChartFrame>
  );
}
