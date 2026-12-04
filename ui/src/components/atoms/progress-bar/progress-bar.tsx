import { cn } from '@/lib/cn';

export interface ProgressBarProps {
  /** 0 to 100. */
  value: number;
  /** Accessible name ("Reading progress", "Loading"). */
  label: string;
  className?: string;
}

/** Thin brand-blue bar: reading progress, page loader. */
export function ProgressBar({ value, label, className }: ProgressBarProps) {
  const clamped = Number.isNaN(value) ? 0 : Math.min(100, Math.max(0, value));
  return (
    <div
      aria-label={label}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={Math.round(clamped)}
      className={cn('w-progress', className)}
      role="progressbar"
    >
      <span className="w-progress__fill" style={{ width: `${clamped}%` }} />
    </div>
  );
}
