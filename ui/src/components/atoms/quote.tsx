import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

/**
 * - block: quotation inside an article, with a blue rule on the left.
 * - pull: a short line lifted from the page to stand out, between top and bottom rules.
 * - statement: a large manifesto or testimonial line without rules.
 */
export type QuoteVariant = 'block' | 'pull' | 'statement';

export interface QuoteProps {
  children: ReactNode;
  variant?: QuoteVariant;
  /** Who said it; shown after a short rule. */
  attribution?: ReactNode;
  /** URL of the source, kept in the `cite` attribute. */
  source?: string;
  className?: string;
}

export function Quote({ children, variant = 'block', attribution, source, className }: QuoteProps) {
  return (
    <figure className={cn('w-quote', `w-quote--${variant}`, className)}>
      <blockquote cite={source} className="w-quote__text">
        {children}
      </blockquote>
      {attribution && <figcaption className="w-quote__attribution">{attribution}</figcaption>}
    </figure>
  );
}
