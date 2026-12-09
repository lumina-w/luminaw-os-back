import type { CSSProperties, ReactNode } from 'react';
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

interface ChartBaseProps {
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

const tone = (series: ChartSeries, index: number): ChartTone =>
  series.tone ?? (((index % 5) + 1) as ChartTone);

function bounds(series: readonly ChartSeries[], stacked = false) {
  const values = stacked
    ? (series[0]?.values.map((_, index) =>
        series.reduce((sum, s) => sum + (s.values[index] ?? 0), 0),
      ) ?? [])
    : series.flatMap((s) => [...s.values]);
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  return { min, max: max === min ? min + 1 : max };
}

function ChartFrame({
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

const HEIGHT = 100;
const x = (index: number, count: number) => ((index + 0.5) / count) * 100;
const y = (value: number, min: number, max: number) =>
  HEIGHT - ((value - min) / (max - min)) * HEIGHT;

function Grid({ min, max }: { min: number; max: number }) {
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

export interface SparklineProps {
  values: readonly number[];
  /** Accessible summary ("Revenue, last 6 months, rising"). */
  label: string;
  tone?: ChartTone;
  className?: string;
}

/** A small trend line beside a figure. */
export function Sparkline({ values, label, tone: slot = 1, className }: SparklineProps) {
  const low = Math.min(...values);
  const top = Math.max(...values);
  const range = top === low ? 1 : top - low;
  const points = values
    .map(
      (value, i) =>
        `${values.length === 1 ? 50 : (i / (values.length - 1)) * 100},${HEIGHT - ((value - low) / range) * HEIGHT}`,
    )
    .join(' ');
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 100 ${HEIGHT}`}
      preserveAspectRatio="none"
      className={cn('w-sparkline', `w-chart--tone-${slot}`, className)}
    >
      <polyline className="w-chart__line" points={points} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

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
