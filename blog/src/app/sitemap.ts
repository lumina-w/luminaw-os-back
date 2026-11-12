import type { MetadataRoute } from 'next';

import { LOCALES, type Locale } from '@/i18n/config';
import { absoluteUrl } from '@/i18n/server';
import { CATEGORIES } from '@/lib/categories';
import { db } from '@/lib/db';
import { publishedWhere } from '@/lib/posts';
import { latestDate } from '@/lib/seo';

// Se arma con los posts publicados de cada request; sin esto `next build`
// intentaría consultar la base.
export const dynamic = 'force-dynamic';

type Entry = MetadataRoute.Sitemap[number];
type Meta = Pick<Entry, 'changeFrequency' | 'priority'>;

/**
 * Una entrada por idioma para una página que tiene la misma ruta interna en los
 * dos. `lastModified` solo se pone cuando es real (la fecha de contenido de esa
 * versión); si no se conoce, se omite en vez de inventarla.
 */
function pageEntries(
  internalPath: string,
  meta: Meta,
  locales: readonly Locale[] = LOCALES,
  lastModified: (locale: Locale) => Date | undefined = () => undefined,
): MetadataRoute.Sitemap {
  const languages: Record<string, string> = Object.fromEntries(locales.map((l) => [l, absoluteUrl(internalPath, l)]));
  if (locales.length > 1) languages['x-default'] = absoluteUrl(internalPath, 'es');
  return locales.map((l) => {
    const modified = lastModified(l);
    return {
      url: absoluteUrl(internalPath, l),
      ...(modified && { lastModified: modified }),
      ...meta,
      alternates: { languages },
    };
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, authors] = await Promise.all([
    db.post.findMany({
      where: publishedWhere,
      select: { id: true, lang: true, slug: true, category: true, updatedAt: true, translationOfId: true },
    }),
    db.user.findMany({
      where: { posts: { some: publishedWhere } },
      select: {
        username: true,
        updatedAt: true,
        posts: { where: publishedWhere, select: { lang: true }, distinct: ['lang'] },
      },
    }),
  ]);

  // Versiones publicadas de cada post (original + traducción), por id de interacción.
  const versions = new Map<string, typeof posts>();
  for (const post of posts) {
    const key = post.translationOfId ?? post.id;
    versions.set(key, [...(versions.get(key) ?? []), post]);
  }

  const postEntries: MetadataRoute.Sitemap = posts.flatMap((post) => {
    if (!LOCALES.includes(post.lang as Locale)) return [];
    const group = versions.get(post.translationOfId ?? post.id) ?? [post];
    const languages: Record<string, string> = Object.fromEntries(
      group
        .filter((v) => LOCALES.includes(v.lang as Locale))
        .map((v) => [v.lang, absoluteUrl(`/posts/${v.slug}`, v.lang as Locale)]),
    );
    const es = group.find((v) => v.lang === 'es');
    if (Object.keys(languages).length > 1 && es) languages['x-default'] = absoluteUrl(`/posts/${es.slug}`, 'es');
    const entry: Entry = {
      url: absoluteUrl(`/posts/${post.slug}`, post.lang as Locale),
      lastModified: post.updatedAt,
      changeFrequency: 'monthly',
      priority: 0.8,
    };
    return [Object.keys(languages).length > 1 ? { ...entry, alternates: { languages } } : entry];
  });

  // Última edición de los posts de cada idioma (y categoría): es lo que cambia en el listado.
  const newest = (lang: Locale, category?: string) =>
    latestDate(posts.filter((p) => p.lang === lang && (!category || p.category === category)).map((p) => p.updatedAt));

  const authorEntries: MetadataRoute.Sitemap = authors.flatMap((a) => {
    const locales = LOCALES.filter((l) => a.posts.some((p) => p.lang === l));
    return pageEntries(`/profile/${a.username}`, { changeFrequency: 'monthly', priority: 0.4 }, locales, () => a.updatedAt);
  });

  return [
    ...pageEntries('/', { changeFrequency: 'weekly', priority: 1 }, LOCALES, (l) => newest(l)),
    ...CATEGORIES.flatMap((c) =>
      pageEntries(`/category/${c.slug}`, { changeFrequency: 'weekly', priority: 0.6 }, LOCALES, (l) => newest(l, c.id)),
    ),
    ...pageEntries('/products', { changeFrequency: 'monthly', priority: 0.5 }),
    ...['/privacy', '/terms'].flatMap((path) => pageEntries(path, { changeFrequency: 'yearly', priority: 0.2 })),
    ...postEntries,
    ...authorEntries,
  ];
}
