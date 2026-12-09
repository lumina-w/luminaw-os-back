import { cn } from '@/lib/cn';
import { HEIGHT } from '@/lib/chart';
import type { ChartTone } from '@/lib/chart';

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
