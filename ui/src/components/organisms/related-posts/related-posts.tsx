import type { ReactNode } from 'react';
import { Heading, Text } from '@/components/atoms/text/text';
import { Figure } from '@/components/molecules/figure/figure';
import { Meta, type MetaItem } from '@/components/molecules/meta/meta';
import { cn } from '@/lib/cn';

export interface RelatedPost {
  id: string;
  title: string;
  href: string;
  description?: ReactNode;
  image?: { src: string; alt: string };
  meta?: MetaItem[];
}

export interface RelatedPostsProps {
  title: ReactNode;
  items: readonly RelatedPost[];
  /** Heading level of the section title (default 2); each post takes the next one. */
  level?: 2 | 3;
  className?: string;
}

/** Further reading after an article: two or three posts with image, title and facts. */
export function RelatedPosts({ title, items, level = 2, className }: RelatedPostsProps) {
  if (items.length === 0) return null;
  return (
    <section className={cn('w-related-posts', className)}>
      <Heading level={level} variant="heading-md">
        {title}
      </Heading>
      <ul className="w-related-posts__list">
        {items.map((item) => (
          <li key={item.id} className="w-related-posts__item">
            {item.image != null ? (
              <Figure src={item.image.src} alt={item.image.alt} ratio="16/9" />
            ) : undefined}
            <Heading level={level === 2 ? 3 : 4} variant="heading-xs">
              <a className="w-related-posts__link" href={item.href}>
                {item.title}
              </a>
            </Heading>
            {item.description != null ? (
              <Text as="div" variant="body-sm" tone="secondary">
                {item.description}
              </Text>
            ) : undefined}
            {item.meta != null && item.meta.length > 0 ? <Meta items={item.meta} /> : undefined}
          </li>
        ))}
      </ul>
    </section>
  );
}
