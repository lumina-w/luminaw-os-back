/* Pieces shared by the chart organisms: series types, scales, the frame and its grid. */
import type { ReactNode } from 'react';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type ChartTone = 1 | 2 | 3 | 4 | 5;

export interface ChartSeries {
  id: string;
  label: string;
  values: readonly number[];
  /** Colour slot `--w-color-chart-<tone>`; defaults to the series order. */
  tone?: ChartTone;
}

export interface ChartBaseProps {
  /** Title of the chart, also its accessible name. */
  label: string;
  description?: ReactNode;
  /** One label per value, along the x axis. */
  categories: readonly string[];
  series: readonly ChartSeries[];
  /** Formats axis ticks and the data table ("$1.2M"). */
  formatValue?: (value: number) => string;
  /** Header of the first column of the hidden data table ("Month"). */
  categoryLabel: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const tone = (series: ChartSeries, index: number): ChartTone =>
  series.tone ?? (((index % 5) + 1) as ChartTone);

export function bounds(series: readonly ChartSeries[], stacked = false) {
  const values = stacked
    ? (series[0]?.values.map((_, index) =>
        series.reduce((sum, s) => sum + (s.values[index] ?? 0), 0),
      ) ?? [])
    : series.flatMap((s) => [...s.values]);
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  return { min, max: max === min ? min + 1 : max };
}

export function ChartFrame({
  label,
  description,
  categories,
  series,
  formatValue = String,
  categoryLabel,
  size = 'md',
  className,
  min,
  max,
  children,
}: ChartBaseProps & { min: number; max: number; children: ReactNode }) {
  const ticks = [max, (max + min) / 2, min];
  return (
    <figure className={cn('w-chart', `w-chart--${size}`, className)}>
      <figcaption className="w-chart__caption">
        <Text as="span" variant="heading-xs">
          {label}
        </Text>
        {description && (
          <Text as="span" variant="body-sm" tone="secondary">
            {description}
          </Text>
        )}
      </figcaption>
      {series.length > 1 && (
        <ul className="w-chart__legend" aria-hidden="true">
          {series.map((s, index) => (
            <li key={s.id} className="w-chart__legend-item">
              <span className={cn('w-chart__swatch', `w-chart--tone-${tone(s, index)}`)} />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div className="w-chart__body" aria-hidden="true">
        <div className="w-chart__ticks">
          {ticks.map((tick, index) => (
            <span key={index}>{formatValue(tick)}</span>
          ))}
        </div>
        <div className="w-chart__plot">{children}</div>
        <div
          className="w-chart__categories"
          style={{ gridTemplateColumns: `repeat(${categories.length}, minmax(0, 1fr))` }}
        >
          {categories.map((category) => (
            <span key={category}>{category}</span>
          ))}
        </div>
      </div>
      <div className="w-sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">{categoryLabel}</th>
              {series.map((s) => (
                <th key={s.id} scope="col">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {categories.map((category, row) => (
              <tr key={category}>
                <th scope="row">{category}</th>
                {series.map((s) => (
                  <td key={s.id}>
                    {s.values[row] === undefined ? '' : formatValue(s.values[row])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export const HEIGHT = 100;
export const x = (index: number, count: number) => ((index + 0.5) / count) * 100;
export const y = (value: number, min: number, max: number) =>
  HEIGHT - ((value - min) / (max - min)) * HEIGHT;

export function Grid({ min, max }: { min: number; max: number }) {
  return (
    <g className="w-chart__grid">
      {[0, 0.5, 1].map((step) => (
        <line
          key={step}
          x1={0}
          x2={100}
          y1={step * HEIGHT}
          y2={step * HEIGHT}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {min < 0 && (
        <line
          className="w-chart__zero"
          x1={0}
          x2={100}
          y1={y(0, min, max)}
          y2={y(0, min, max)}
          vectorEffect="non-scaling-stroke"
        />
      )}
    </g>
  );
}
