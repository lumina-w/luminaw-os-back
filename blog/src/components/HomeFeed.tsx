import { IconArrowRight } from '@/components/icons';
import { Pagination } from '@/components/Pagination';
import { PostCard } from '@/components/PostCard';
import { PostRow } from '@/components/PostRow';
import Link from '@/i18n/client';
import { pluralize } from '@/i18n/format';
import { getT } from '@/i18n/server';
import { CATEGORIES, getCategory } from '@/lib/categories';
import { pageHref } from '@/lib/pagination';
import type { PostSummary } from '@/lib/posts';

type Props = {
  /** Posts de la página actual (sin el destacado). */
  posts: PostSummary[];
  /** Posts que cumplen el filtro (sin el destacado), para el contador y la paginación. */
  total: number;
  /** Posts publicados por categoría y en total, para los chips. */
  counts: Record<string, number>;
  totalAll: number;
  activeCat: string;
  page: number;
  totalPages: number;
};

/** Filtro por categoría + "Últimos posts" + "Más en el archivo" del home. Todo por links: el filtro y la página viven en la URL. */
export async function HomeFeed({ posts, total, counts, totalAll, activeCat, page, totalPages }: Props) {
  const { t } = await getT();
  const th = t.home.feed;
  const recent = posts.slice(0, 6);
  const more = posts.slice(6);
  const activeCategory = activeCat === 'all' ? undefined : getCategory(activeCat);
  const catParam = activeCategory?.slug;

  return (
    <>
      <div className="filterbar">
        <div className="container filterbar__inner">
          <span className="filterbar__label">{th.filter}</span>
          <Link
            className={`chip ${activeCat === 'all' ? 'active' : ''}`}
            href="/"
            aria-current={activeCat === 'all' ? 'true' : undefined}
          >
            {th.all} <span className="chip__count">{totalAll}</span>
          </Link>
          {CATEGORIES.map((c) => (
            <Link
              key={c.id}
              className={`chip ${activeCat === c.id ? 'active' : ''}`}
              href={pageHref('/', { category: c.slug }, 1)}
              aria-current={activeCat === c.id ? 'true' : undefined}
            >
              {t.categories[c.id].name} <span className="chip__count">{counts[c.id] ?? 0}</span>
            </Link>
          ))}
          <div className="filterbar__right">
            <Link className="chip plain" href={`/category/${activeCategory?.slug ?? CATEGORIES[0].slug}`}>
              <IconArrowRight size={13} stroke={2} /> {th.viewCategory}
            </Link>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="container">
          <div className="sect-head">
            <div>
              <h2>{th.latest}</h2>
              <p className="sect-head__lead">{th.latestLead}</p>
            </div>
            <span className="meta">{pluralize(th.results, total)}</span>
          </div>
          {recent.length > 0 ? (
            <div className="grid">
              {recent.map((p, i) => (
                <PostCard key={p.id} post={p} size={i === 0 ? 'lg' : 'default'} />
              ))}
            </div>
          ) : (
            <p className="empty">{th.empty}</p>
          )}
        </div>
      </section>

      {more.length > 0 && (
        <section className="section section--tight" style={{ borderTop: '1px solid var(--border-base)' }}>
          <div className="container">
            <div className="sect-head">
              <div>
                <h2>{th.archive}</h2>
                <p className="sect-head__lead">{th.archiveLead}</p>
              </div>
            </div>
            <div className="post-list">
              {more.map((p) => (
                <PostRow key={p.id} post={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {totalPages > 1 && (
        <section className="section section--tight">
          <div className="container">
            <Pagination basePath="/" params={{ category: catParam }} page={page} totalPages={totalPages} />
          </div>
        </section>
      )}
    </>
  );
}
