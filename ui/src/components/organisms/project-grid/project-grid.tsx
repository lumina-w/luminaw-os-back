import type { ReactNode } from 'react';
import { Badge } from '@/components/atoms/badge/badge';
import { Heading, Text } from '@/components/atoms/text/text';
import { Figure } from '@/components/molecules/figure/figure';
import { cn } from '@/lib/cn';

export interface ProjectGridItem {
  id: string;
  title: string;
  href: string;
  description?: ReactNode;
  image?: { src: string; alt: string };
  /** Stack, sector or role. */
  tags?: readonly string[];
  /** Year, client. */
  meta?: ReactNode;
}

export interface ProjectGridProps {
  items: readonly ProjectGridItem[];
  /** Makes the first project span the full width. */
  featuredFirst?: boolean;
  /** Heading level of each title (default 2). */
  level?: 2 | 3;
  className?: string;
}

/** Projects or case studies as image cards that link to their page. */
export function ProjectGrid({
  items,
  featuredFirst = false,
  level = 2,
  className,
}: ProjectGridProps) {
  return (
    <ul
      className={cn(
        'w-project-grid',
        featuredFirst ? 'w-project-grid--featured' : undefined,
        className,
      )}
    >
      {items.map((item) => (
        <li key={item.id} className="w-project-grid__item">
          {item.image != null ? (
            <Figure src={item.image.src} alt={item.image.alt} ratio="16/9" />
          ) : undefined}
          <div className="w-project-grid__body">
            {item.meta != null ? (
              <Text as="div" variant="caption" tone="secondary">
                {item.meta}
              </Text>
            ) : undefined}
            <Heading level={level} variant="heading-md">
              <a className="w-project-grid__link" href={item.href}>
                {item.title}
              </a>
            </Heading>
            {item.description != null ? (
              <Text as="div" tone="secondary">
                {item.description}
              </Text>
            ) : undefined}
            {item.tags != null && item.tags.length > 0 ? (
              <div className="w-project-grid__tags">
                {item.tags.map((tag) => (
                  <Badge key={tag} variant="subtle">
                    {tag}
                  </Badge>
                ))}
              </div>
            ) : undefined}
          </div>
        </li>
      ))}
    </ul>
  );
}
