import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface ArticlePageProps {
  /** A reading progress bar fixed at the top. */
  progress?: ReactNode;
  /** Usually a `PageHeader` with the byline in `meta` and the share actions in `actions`. */
  header: ReactNode;
  /** A full-width cover under the header (`Figure`). */
  cover?: ReactNode;
  /** The table of contents, a left rail from the large breakpoint, above the body below it. */
  toc?: ReactNode;
  /** The article body. */
  children: ReactNode;
  /** A right rail from the large breakpoint (author, share, related posts), after the body below it. */
  aside?: ReactNode;
  /** Under the article, full width: comments, newsletter, more posts. */
  after?: ReactNode;
  className?: string;
}

/** A long read: header, cover, optional side rails, the body and what follows it. */
export function ArticlePage({
  progress,
  header,
  cover,
  toc,
  children,
  aside,
  after,
  className,
}: ArticlePageProps) {
  return (
    <article
      className={cn(
        'w-page',
        'w-article-page',
        toc != null && toc !== false ? 'w-article-page--toc' : undefined,
        aside != null && aside !== false ? 'w-article-page--aside' : undefined,
        className,
      )}
    >
      {progress && <div className="w-article-page__progress">{progress}</div>}
      {header}
      {cover && <div className="w-article-page__cover">{cover}</div>}
      <div className="w-article-page__layout">
        {toc && <nav className="w-article-page__toc">{toc}</nav>}
        <div className="w-article-page__body">{children}</div>
        {aside && <aside className="w-article-page__aside">{aside}</aside>}
      </div>
      {after && <div className="w-article-page__after">{after}</div>}
    </article>
  );
}
