import { absoluteUrl, getT } from '@/i18n/server';
import { buildFeed } from '@/lib/feed';
import { getPublishedPosts } from '@/lib/posts';
import { IN_LANGUAGE } from '@/lib/seo';
import { SITE, SITE_URL } from '@/lib/site';

export const dynamic = 'force-dynamic';

/** Feed del idioma del request: el middleware reescribe `/en/feed.xml` a esta ruta con `x-lang=en`. */
export async function GET() {
  const { t, locale } = await getT();
  const posts = await getPublishedPosts(locale, {}, { take: 30 });
  const body = buildFeed({
    title: `${SITE.name} · ${SITE.brand}`,
    link: absoluteUrl('/', locale),
    description: t.seo.siteDescription,
    language: IN_LANGUAGE[locale],
    selfUrl: absoluteUrl('/feed.xml', locale),
    copyright: `© ${new Date().getFullYear()} ${SITE.brand}`,
    imageUrl: `${SITE_URL}/brand/logo-w-sm.png`,
    items: posts.map((p) => ({
      title: p.title,
      url: absoluteUrl(`/posts/${p.slug}`, locale),
      description: p.excerpt,
      category: p.categoryName,
      author: p.author.name,
      date: p.date,
    })),
  });

  return new Response(body, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 's-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
