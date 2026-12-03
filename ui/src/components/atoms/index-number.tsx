import { cn } from '../../lib/cn';

export type IndexTone = 'accent' | 'link' | 'muted';

export interface IndexProps {
  /** Position in a list; rendered with two digits (`01`). */
  value: number;
  tone?: IndexTone;
  className?: string;
}

export function Index({ value, tone = 'accent', className }: IndexProps) {
  return (
    <span className={cn('w-index', `w-index--${tone}`, className)}>
      {String(value).padStart(2, '0')}
    </span>
  );
}

export interface NumeralProps {
  /** Rendered with two digits (`01`). */
  value: number;
  className?: string;
}

/**
 * Large, faint decorative number behind a section or card. Drawn by CSS from `data-value`, so
 * it is not text: screen readers and contrast checks skip it.
 */
export function Numeral({ value, className }: NumeralProps) {
  return (
    <span
      aria-hidden="true"
      className={cn('w-numeral', className)}
      data-value={String(value).padStart(2, '0')}
    />
  );
}
