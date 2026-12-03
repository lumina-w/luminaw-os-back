import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from '@/components/atoms/icon/icon';

export type StatSize = 'sm' | 'md' | 'lg';

export interface StatTrend {
  direction: 'up' | 'down';
  /** Change in words, read by screen readers too ("12% more than May"). */
  children: ReactNode;
  /** Whether the change is good news; colors it green or red. Defaults to up = positive. */
  positive?: boolean;
}

export interface StatProps {
  value: ReactNode;
  label: ReactNode;
  /** Muted source or period ("2025, Colombia"). */
  note?: ReactNode;
  trend?: StatTrend;
  size?: StatSize;
  className?: string;
}

/** A figure that matters: results on landing pages, KPIs in dashboards. */
export function Stat({ value, label, note, trend, size = 'md', className }: StatProps) {
  const positive = trend ? (trend.positive ?? trend.direction === 'up') : false;
  return (
    <div className={cn('w-stat', `w-stat--${size}`, className)}>
      <span className="w-stat__value">{value}</span>
      <span className="w-stat__label">{label}</span>
      {trend && (
        <span className={cn('w-stat__trend', positive ? 'w-tone--success' : 'w-tone--danger')}>
          <Icon name={trend.direction === 'up' ? 'arrow-up' : 'arrow-down'} size="sm" />
          {trend.children}
        </span>
      )}
      {note && <span className="w-stat__note">{note}</span>}
    </div>
  );
}
