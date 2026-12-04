import type { ImgHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type FigureRatio = 'auto' | '1/1' | '4/3' | '4/5' | '16/9' | 'og';

export interface FigureProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'className'> {
  src: string;
  /** Describes the image; empty only when the caption already says everything. */
  alt: string;
  caption?: ReactNode;
  /** `og` is the 1200 x 630 social card. */
  ratio?: FigureRatio;
  /** Adds the brand blue bar under the image (portraits, featured shots). */
  accentBar?: boolean;
  className?: string;
}

export function Figure({
  caption,
  ratio = 'auto',
  accentBar = false,
  className,
  alt,
  loading = 'lazy',
  ...img
}: FigureProps) {
  return (
    <figure className={cn('w-figure', className)}>
      <div
        className={cn(
          'w-figure__frame',
          `w-figure__frame--${ratio.replace('/', '-')}`,
          accentBar && 'w-figure__frame--bar',
        )}
      >
        <img alt={alt} className="w-figure__image" loading={loading} {...img} />
      </div>
      {caption && <figcaption className="w-figure__caption">{caption}</figcaption>}
    </figure>
  );
}
