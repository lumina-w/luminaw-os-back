import { cn } from '../../lib/cn';

export type SkeletonShape = 'text' | 'block' | 'circle';

export interface SkeletonProps {
  shape?: SkeletonShape;
  /** Rows for `text`; the last one is shorter, like a paragraph. */
  lines?: number;
  /** CSS width (`12rem`, `60%`); `circle` uses it for both sides. */
  width?: string;
  /** CSS height for `block`. */
  height?: string;
  className?: string;
}

/**
 * Placeholder with the shape of content still loading (cards, avatars, text). Hidden from
 * screen readers: the region that loads sets `aria-busy` and says what it is waiting for.
 */
export function Skeleton({ shape = 'text', lines = 1, width, height, className }: SkeletonProps) {
  const classes = cn('w-skeleton', `w-skeleton--${shape}`, className);
  if (shape === 'text') {
    return (
      <span aria-hidden="true" className="w-skeleton-lines" style={{ width }}>
        {Array.from({ length: lines }, (_, index) => (
          <span className={classes} key={index} />
        ))}
      </span>
    );
  }
  const size = shape === 'circle' ? { width, height: width } : { width, height };
  return <span aria-hidden="true" className={classes} style={size} />;
}
