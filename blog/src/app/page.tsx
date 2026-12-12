import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Byline } from '@/components/Byline';
import { CoverArt } from '@/components/CoverArt';
import { HomeFeed } from '@/components/HomeFeed';
import { IconArrowRight } from '@/components/icons';
import { JsonLd } from '@/components/JsonLd';
import { Newsletter } from '@/components/Newsletter';
import Link from '@/i18n/client';
import { fmt, pluralize } from '@/i18n/format';
import { localizedMetadata } from '@/i18n/seo';
import { absoluteUrl, getT } from '@/i18n/server';
import { CATEGORIES, getCategoryBySlug } from '@/lib/categories';
import { fmtDateLong } from '@/lib/format';
import { paginate, parsePage } from '@/lib/pagination';
import {
  countPublishedPosts,
  getCategoryCounts,
  getFeaturedPost,
  getPublishedAuthors,
  getPublishedPosts,
} from '@/lib/posts';
import { blogJsonLd, IN_LANGUAGE } from '@/lib/seo';
import { SITE, SITE_URL } from '@/lib/site';

type SearchParams = Promise<{ page?: string; category?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const { t, locale } = await getT();
  const params = await searchParams;
  const cat = getCategoryBySlug(params.category ?? '');
  const page = parsePage(params.page);
  // El home filtrado por categoría repite la página de esa categoría: su canonical es esa página.
  if (cat) {
    const copy = t.categories[cat.id];
    return { title: copy.name, description: copy.blurb, ...localizedMetadata(locale, `/category/${cat.slug}${page > 1 ? `?page=${page}` : ''}`) };
  }
  return {
    ...(page > 1 && { title: fmt(t.seo.page, { page }) }),
    description: t.seo.siteDescription,
    ...localizedMetadata(locale, page > 1 ? `/?page=${page}` : '/'),
  };
}

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const { t, locale } = await getT();
  const th = t.home;
  const params = await searchParams;
  const activeCat = getCategoryBySlug(params.category ?? '')?.id ?? 'all';

  const [featured, counts, authors] = await Promise.all([
    getFeaturedPost(locale),
    getCategoryCounts(locale),
    getPublishedAuthors(locale),
  ]);
  const totalAll = Object.values(counts).reduce((sum, n) => sum + n, 0);

  // El destacado encabeza la primera página; el resto del listado (filtrado y
  // paginado en la base) no lo repite.
  const where = {
    ...(featured ? { id: { not: featured.id } } : {}),
    ...(activeCat !== 'all' ? { category: activeCat } : {}),
  };
  const total = await countPublishedPosts(locale, where);
  const pageInfo = paginate(total, parsePage(params.page));
  if (pageInfo.outOfRange) notFound();
  const posts = await getPublishedPosts(locale, where, { skip: pageInfo.skip, take: pageInfo.take });

  return (
    <>
      <JsonLd
        data={blogJsonLd({
          siteUrl: SITE_URL,
          mainSite: SITE.mainSite,
          name: `${SITE.name} · ${SITE.brand}`,
          description: t.seo.siteDescription,
          url: absoluteUrl('/', locale),
          inLanguage: IN_LANGUAGE[locale],
        })}
      />
      <section className="home-hero">
        <div className="container home-hero__inner">
          <div className="home-hero__kicker">
            <span>{th.hero.kicker}</span>
            <span>·</span>
            <span>{th.hero.from}</span>
          </div>
          <h1 className="home-hero__h">
            {th.hero.title} <em>{th.hero.titleEm}</em>
          </h1>
          <p className="home-hero__sub">
            {th.hero.sub}
          </p>
          <div className="home-hero__bottom">
            <div className="home-hero__count">
              {totalAll}
              <small>
                {pluralize(th.hero.postsPublished, totalAll)} · {authors.length}{' '}
                {pluralize(th.hero.authors, authors.length)}
              </small>
            </div>
            <div className="eyebrow-row" style={{ gap: '8px', flexWrap: 'wrap' }}>
              {CATEGORIES.map((c) => (
                <Link key={c.id} className="tag tag--ghost" href={`/category/${c.slug}`}>
                  {t.categories[c.id].name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {featured ? (
        <>
          {pageInfo.page === 1 && (
            <section className="featured">
              <div className="featured__grid">
                <Link className="featured__cover" href={`/posts/${featured.slug}`} aria-label={featured.title}>
                  <CoverArt cover={featured.coverArt} image={featured.cover} priority sizes="(min-width: 900px) 55vw, 100vw" />
                </Link>
                <div className="featured__copy">
                  <div className="eyebrow-row" style={{ gap: '10px' }}>
                    <span className="tag tag--solid">{th.featured}</span>
                    <span className="meta">
                      {fmtDateLong(featured.date, locale)} · {featured.readMinutes} min
                    </span>
                  </div>
                  <h2>
                    <Link href={`/posts/${featured.slug}`}>{featured.title}</Link>
                  </h2>
                  <p className="featured__excerpt">{featured.excerpt}</p>
                  <div className="featured__byline">
                    <Byline author={featured.author} size="lg" />
                  </div>
                  <Link className="featured__cta" href={`/posts/${featured.slug}`}>
                    {th.readArticle} <IconArrowRight size={14} stroke={2} />
                  </Link>
                </div>
              </div>
            </section>
          )}
          <HomeFeed
            posts={posts}
            total={total}
            counts={counts}
            totalAll={totalAll}
            activeCat={activeCat}
            page={pageInfo.page}
            totalPages={pageInfo.totalPages}
          />
        </>
      ) : (
        <section className="section">
          <div className="container">
            <div className="sect-head">
              <div>
                <h2>{th.comingSoon}</h2>
                <p className="sect-head__lead">{th.comeBack}</p>
              </div>
            </div>
          </div>
        </section>
      )}

      <Newsletter />
    </>
  );
}
