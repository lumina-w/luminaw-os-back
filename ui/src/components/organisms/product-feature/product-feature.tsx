import type { ReactNode } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Text } from '@/components/atoms/text/text';
import { SectionHeader } from '@/components/molecules/section-header/section-header';
import { cn } from '@/lib/cn';

export interface ProductFeatureProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  index?: number;
  description?: ReactNode;
  /** What it does, as short points with a check. */
  points?: readonly ReactNode[];
  actions?: ReactNode;
  /** Screenshot, figure or illustration. */
  media?: ReactNode;
  /** Puts the media first on wide screens, to alternate sections. */
  reverse?: boolean;
  className?: string;
}

/** One capability of a product or a solution: copy and points beside a visual. */
export function ProductFeature({
  title,
  eyebrow,
  index,
  description,
  points,
  actions,
  media,
  reverse = false,
  className,
}: ProductFeatureProps) {
  return (
    <section
      className={cn(
        'w-product-feature',
        media != null ? 'w-product-feature--split' : undefined,
        reverse ? 'w-product-feature--reverse' : undefined,
        className,
      )}
    >
      <div className="w-product-feature__copy">
        <SectionHeader title={title} label={eyebrow} index={index} intro={description} />
        {points != null && points.length > 0 ? (
          <ul className="w-check-list">
            {points.map((point, position) => (
              <li key={position} className="w-check-list__item">
                <Icon name="check" size="sm" className="w-check-list__icon" />
                <Text as="span">{point}</Text>
              </li>
            ))}
          </ul>
        ) : undefined}
        {actions != null ? <div className="w-product-feature__actions">{actions}</div> : undefined}
      </div>
      {media != null ? <div className="w-product-feature__media">{media}</div> : undefined}
    </section>
  );
}
