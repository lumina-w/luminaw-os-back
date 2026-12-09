import type { ReactNode } from 'react';
import { Eyebrow } from '@/components/atoms/eyebrow/eyebrow';
import { Heading, Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface HeroProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  /** One primary and at most one secondary button. */
  actions?: ReactNode;
  /** Portrait, product shot or illustration; with it the hero splits in two columns. */
  media?: ReactNode;
  /** Social proof under the actions: client logos, figures, a rating. */
  proof?: ReactNode;
  /** `center` for a hero without media. */
  align?: 'start' | 'center';
  className?: string;
}

/** The opening of a marketing page: the promise, a line of copy, the actions and a visual. */
export function Hero({
  title,
  eyebrow,
  description,
  actions,
  media,
  proof,
  align = 'start',
  className,
}: HeroProps) {
  return (
    <section
      className={cn(
        'w-hero',
        media != null ? 'w-hero--split' : undefined,
        align === 'center' ? 'w-hero--center' : undefined,
        className,
      )}
    >
      <div className="w-hero__copy">
        {eyebrow != null ? <Eyebrow>{eyebrow}</Eyebrow> : undefined}
        <Heading level={1} variant={media != null ? 'display-lg' : 'display-xl'}>
          {title}
        </Heading>
        {description != null ? (
          <Text as="div" variant="lead" tone="secondary">
            {description}
          </Text>
        ) : undefined}
        {actions != null ? <div className="w-hero__actions">{actions}</div> : undefined}
        {proof != null ? <div className="w-hero__proof">{proof}</div> : undefined}
      </div>
      {media != null ? <div className="w-hero__media">{media}</div> : undefined}
    </section>
  );
}
