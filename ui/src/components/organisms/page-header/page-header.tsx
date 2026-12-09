import type { ReactNode } from 'react';
import { Eyebrow } from '@/components/atoms/eyebrow/eyebrow';
import { Heading, Text, type HeadingLevel } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface PageHeaderProps {
  title: ReactNode;
  /** Small label above the title (a module group, a category). */
  eyebrow?: ReactNode;
  /** One or two sentences under the title. */
  description?: ReactNode;
  /** A row under the description: dates, counts, tags, a byline. */
  meta?: ReactNode;
  /** Buttons for the page, on the right from the small breakpoint, under the text below it. */
  actions?: ReactNode;
  /** An avatar, logo or image before the text (author and profile pages). */
  media?: ReactNode;
  /** Figures under the header, usually a `StatGrid`. */
  stats?: ReactNode;
  /** `page` for app screens, `hero` for the large public headers. */
  size?: 'page' | 'hero';
  /** Level of the title; keep 1 unless the page already has its heading. */
  level?: HeadingLevel;
  className?: string;
}

/**
 * The heading of a page: title with optional eyebrow, description, meta row, actions, media and
 * stats. Every part but the title is optional and appears only when it is passed.
 */
export function PageHeader({
  title,
  eyebrow,
  description,
  meta,
  actions,
  media,
  stats,
  size = 'page',
  level = 1,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('w-page-header', `w-page-header--${size}`, className)}>
      <div className="w-page-header__main">
        {media && <div className="w-page-header__media">{media}</div>}
        <div className="w-page-header__text">
          {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
          <Heading level={level} variant={size === 'hero' ? 'display-sm' : 'heading-lg'}>
            {title}
          </Heading>
          {description && (
            <Text variant={size === 'hero' ? 'lead' : 'body-md'} tone="secondary">
              {description}
            </Text>
          )}
          {meta && <div className="w-page-header__meta">{meta}</div>}
        </div>
        {actions && <div className="w-page-header__actions">{actions}</div>}
      </div>
      {stats && <div className="w-page-header__stats">{stats}</div>}
    </header>
  );
}
