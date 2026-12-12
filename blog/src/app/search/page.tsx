import type { Metadata } from 'next';

import { PostRow } from '@/components/PostRow';
import { SearchBar } from '@/components/SearchBar';
import Link from '@/i18n/client';
import { pluralize } from '@/i18n/format';
import { localizedMetadata } from '@/i18n/seo';
import { getT } from '@/i18n/server';
import { CATEGORIES } from '@/lib/categories';
import { db } from '@/lib/db';
import { summaryInclude, toSummary } from '@/lib/posts';
import { searchWhere } from '@/lib/search';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return { title: t.home.meta.searchTitle, robots: { index: false }, ...localizedMetadata(locale, '/search') };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { t, locale } = await getT();
  const ts = t.home.search;
  const q = ((await searchParams).q ?? '').slice(0, 100);
  const ql = q.trim();
  const results = ql
    ? (
        await db.post.findMany({ where: { ...searchWhere(ql), lang: locale }, orderBy: { publishedAt: 'desc' }, include: summaryInclude })
      ).map(toSummary)
    : [];

  return (
    <>
      <section className="section-hero">
        <div className="container">
          <div className="section-hero__kicker">{ts.kicker}</div>
          <h1 className="section-hero__h">
            {ts.heading} <em>{ts.headingEm}</em>.
          </h1>
          <p className="section-hero__sub">
            {ts.sub}{' '}
            <kbd
              style={{
                fontFamily: 'ui-monospace, monospace',
                padding: '2px 6px',
                background: 'var(--bg-soft)',
                border: '1px solid var(--border-base)',
              }}
            >
              ⌘K
            </kbd>
          </p>
          <div style={{ marginTop: '32px' }}>
            <SearchBar initialQuery={q} />
            <div className="search-page__count" role="status" aria-live="polite">
              {ql ? pluralize(ts.count, results.length, { q }) : ts.hint}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {ql && results.length === 0 && (
            <div style={{ textAlign: 'center', padding: '48px 0' }}>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: '2rem',
                  letterSpacing: '-0.03em',
                  color: 'var(--text-primary)',
                }}
              >
                {ts.noResults}
              </div>
              <p style={{ marginTop: '12px', color: 'var(--text-muted)' }}>
                {ts.noResultsHint}
              </p>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '24px', flexWrap: 'wrap' }}>
                {CATEGORIES.map((c) => (
                  <Link key={c.id} className="tag tag--ghost" href={`/category/${c.slug}`}>
                    {t.categories[c.id].name}
                  </Link>
                ))}
              </div>
            </div>
          )}
          {results.length > 0 && (
            <h2 className="sr-only">{ts.resultsHeading}</h2>
          )}
          {results.length > 0 && (
            <div className="post-list">
              {results.map((p) => (
                <PostRow key={p.id} post={p} />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
