import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { CategoryFeed } from '@/components/CategoryFeed';
import { Newsletter } from '@/components/Newsletter';
import { JsonLd } from '@/components/JsonLd';
import { fmt, pluralize } from '@/i18n/format';
import { localizedMetadata } from '@/i18n/seo';
import { absoluteUrl, getT } from '@/i18n/server';
import { getCategoryBySlug, parseCategorySort } from '@/lib/categories';
import { paginate, parsePage } from '@/lib/pagination';
import { getCategoryStats, getPublishedPosts, getPublishedPostsByLength } from '@/lib/posts';
import { breadcrumbJsonLd, collectionPageJsonLd, IN_LANGUAGE } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ page?: string; sort?: string }>;

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SearchParams }): Promise<Metadata> {
  const { t, locale } = await getT();
  const cat = getCategoryBySlug((await params).id);
  if (!cat) return { title: t.home.meta.categoryNotFound, robots: { index: false } };
  const copy = t.categories[cat.id];
  // El orden (?sort=) no cambia el contenido: el canonical lo ignora. La paginación sí: cada página es la suya.
  const page = parsePage((await searchParams).page);
  return {
    title: page > 1 ? `${copy.name} · ${fmt(t.seo.page, { page })}` : copy.name,
    description: copy.blurb,
    ...localizedMetadata(locale, `/category/${cat.slug}${page > 1 ? `?page=${page}` : ''}`),
  };
}

export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { t, locale } = await getT();
  const th = t.home.category;
  const cat = getCategoryBySlug((await params).id);
  if (!cat) notFound();
  const copy = t.categories[cat.id];
  const query = await searchParams;
  const sort = parseCategorySort(query.sort);

  const stats = await getCategoryStats(locale, cat.id);
  const pageInfo = paginate(stats.posts, parsePage(query.page));
  if (pageInfo.outOfRange) notFound();
  const { skip, take } = pageInfo;

  const posts =
    sort === 'long-read'
      ? await getPublishedPostsByLength(locale, cat.id, skip, take)
      : await getPublishedPosts(
          locale,
          { category: cat.id },
          {
            skip,
            take,
            orderBy:
              sort === 'popular' ? [{ likes: { _count: 'desc' } }, { publishedAt: 'desc' }] : { publishedAt: 'desc' },
          },
        );

  const url = absoluteUrl(`/category/${cat.slug}`, locale);

  return (
    <>
      <JsonLd
        data={collectionPageJsonLd({
          url,
          name: copy.name,
          description: copy.blurb,
          inLanguage: IN_LANGUAGE[locale],
          websiteId: `${SITE_URL}/#website`,
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: t.nav.home, url: absoluteUrl('/', locale) },
          { name: copy.name, url },
        ])}
      />
      <section className="section-hero">
        <div className="container">
          <div className="section-hero__kicker">{th.kicker}</div>
          <h1 className="section-hero__h">{copy.name}.</h1>
          <p className="section-hero__sub">{copy.blurb}</p>
          <div className="section-hero__meta">
            <span>
              <strong>{stats.posts}</strong> {pluralize(th.posts, stats.posts)}
            </span>
            <span>
              <strong>{stats.authors}</strong> {pluralize(th.authors, stats.authors)}
            </span>
            <span>
              <strong>{stats.minutes}</strong> {pluralize(th.minutes, stats.minutes)}
            </span>
          </div>
        </div>
      </section>

      <CategoryFeed
        posts={posts}
        basePath={`/category/${cat.slug}`}
        sort={sort}
        page={pageInfo.page}
        totalPages={pageInfo.totalPages}
      />

      <Newsletter />
    </>
  );
}
