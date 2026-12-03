import { cn } from '../../lib/cn';

export type SpinnerSize = 'sm' | 'md' | 'lg';

export interface SpinnerProps {
  size?: SpinnerSize;
  /** Announced as a status. Omit when the parent already reports it (aria-busy on a button). */
  label?: string;
  className?: string;
}

export function Spinner({ size = 'md', label, className }: SpinnerProps) {
  const spinner = (
    <span aria-hidden="true" className={cn('w-spinner', `w-spinner--${size}`, className)} />
  );
  if (!label) return spinner;
  return (
    <span className="w-spinner-status" role="status">
      {spinner}
      <span className="w-sr-only">{label}</span>
    </span>
  );
}
