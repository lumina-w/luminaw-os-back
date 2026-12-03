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
