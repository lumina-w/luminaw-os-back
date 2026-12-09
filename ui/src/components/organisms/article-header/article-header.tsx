import type { ReactNode } from 'react';
import { Eyebrow } from '@/components/atoms/eyebrow/eyebrow';
import { Heading, Text } from '@/components/atoms/text/text';
import { TextLink } from '@/components/atoms/text-link/text-link';
import { Byline, type BylineProps } from '@/components/molecules/byline/byline';
import { Meta, type MetaItem } from '@/components/molecules/meta/meta';
import { cn } from '@/lib/cn';

export interface ArticleHeaderProps {
  title: ReactNode;
  /** Category or section, linked when it has an `href`. */
  category?: { label: string; href?: string };
  /** Standfirst under the title. */
  description?: ReactNode;
  author?: BylineProps;
  /** Date, reading time and similar facts. */
  meta?: MetaItem[];
  /** Share or save actions, at the end of the byline row. */
  actions?: ReactNode;
  /** Cover image or art, under the text. */
  cover?: ReactNode;
  className?: string;
}

/** Title block of an article: category, title, standfirst, author, facts, actions and cover. */
export function ArticleHeader({
  title,
  category,
  description,
  author,
  meta,
  actions,
  cover,
  className,
}: ArticleHeaderProps) {
  const hasRow = author != null || (meta != null && meta.length > 0) || actions != null;
  return (
    <header className={cn('w-article-header', className)}>
      {category != null ? (
        <Eyebrow>
          {category.href != null ? (
            <TextLink href={category.href}>{category.label}</TextLink>
          ) : (
            category.label
          )}
        </Eyebrow>
      ) : undefined}
      <Heading level={1} variant="display-md">
        {title}
      </Heading>
      {description != null ? (
        <Text as="div" variant="lead" tone="secondary">
          {description}
        </Text>
      ) : undefined}
      {hasRow ? (
        <div className="w-article-header__row">
          <div className="w-article-header__facts">
            {author != null ? <Byline {...author} /> : undefined}
            {meta != null && meta.length > 0 ? <Meta items={meta} /> : undefined}
          </div>
          {actions != null ? <div className="w-article-header__actions">{actions}</div> : undefined}
        </div>
      ) : undefined}
      {cover != null ? <div className="w-article-header__cover">{cover}</div> : undefined}
    </header>
  );
}
