'use client';

import { useState } from 'react';

import { IconGrid, IconList } from '@/components/icons';
import { Pagination } from '@/components/Pagination';
import { PostCard } from '@/components/PostCard';
import { PostRow } from '@/components/PostRow';
import Link, { useT } from '@/i18n/client';
import type { CategorySort } from '@/lib/categories';
import { pageHref } from '@/lib/pagination';
import type { PostSummary } from '@/lib/posts';

const SORTS: CategorySort[] = ['recent', 'popular', 'long-read'];

type Props = {
  /** Posts de la página actual, ya ordenados por el server. */
  posts: PostSummary[];
  basePath: string;
  sort: CategorySort;
  page: number;
  totalPages: number;
};

/** El orden y la página viven en la URL (links); la vista grid/lista es solo presentación. */
export function CategoryFeed({ posts, basePath, sort, page, totalPages }: Props) {
  const t = useT().home;
  const [view, setView] = useState<'grid' | 'list'>('grid');

  return (
    <>
      <div className="filterbar">
        <div className="container filterbar__inner">
          <span className="filterbar__label">{t.category.sortLabel}</span>
          {SORTS.map((id) => (
            <Link
              key={id}
              className={`chip ${sort === id ? 'active' : ''}`}
              href={pageHref(basePath, { sort: id === 'recent' ? undefined : id }, 1)}
              aria-current={sort === id ? 'true' : undefined}
            >
              {t.category.sort[id]}
            </Link>
          ))}
          <div className="filterbar__right">
            <button
              className={`chip ${view === 'grid' ? 'active' : ''}`}
              onClick={() => setView('grid')}
              aria-label={t.category.viewGrid}
              aria-pressed={view === 'grid'}
            >
              <IconGrid size={14} />
            </button>
            <button
              className={`chip ${view === 'list' ? 'active' : ''}`}
              onClick={() => setView('list')}
              aria-label={t.category.viewList}
              aria-pressed={view === 'list'}
            >
              <IconList size={14} />
            </button>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="container">
          <h2 className="sr-only">{t.category.listHeading}</h2>
          {posts.length === 0 ? (
            <p className="empty">{t.feed.empty}</p>
          ) : view === 'grid' ? (
            <div className="grid">
              {posts.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          ) : (
            <div className="post-list">
              {posts.map((p) => (
                <PostRow key={p.id} post={p} />
              ))}
            </div>
          )}
          <Pagination
            basePath={basePath}
            params={{ sort: sort === 'recent' ? undefined : sort }}
            page={page}
            totalPages={totalPages}
          />
        </div>
      </section>
    </>
  );
}
