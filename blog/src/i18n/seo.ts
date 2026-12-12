import type { Metadata } from 'next';

import { DEFAULT_OG_IMAGE, SITE } from '@/lib/site';

import { LOCALES, OG_LOCALE, type Locale } from '@/i18n/config';
import { absoluteUrl } from '@/i18n/server';

type Image = { url: string; width?: number; height?: number; alt?: string };

/** Imagen de marca que se usa cuando una página no tiene una propia. */
export const DEFAULT_OG_IMAGES: Image[] = [
  { url: DEFAULT_OG_IMAGE, width: 1200, height: 675, alt: `${SITE.name} · ${SITE.brand}` },
];

/**
 * `alternates`, `openGraph` y `twitter` de una página: canonical en su idioma,
 * hreflang hacia cada versión, og:locale, imagen de marca y tarjeta de Twitter.
 * Para un post, cuyo slug cambia de idioma, se pasa `paths` con la ruta interna
 * de cada versión que exista. Como el `openGraph` de una página reemplaza al del
 * layout completo, aquí se repiten `siteName`, `type` e imágenes.
 */
export function localizedMetadata(
  locale: Locale,
  internalPath: string,
  paths: Partial<Record<Locale, string>> = {},
): Required<Pick<Metadata, 'alternates' | 'openGraph' | 'twitter'>> & {
  openGraph: { url: string; locale: string; alternateLocale: string[] };
} {
  const versions = Object.fromEntries(LOCALES.map((l) => [l, paths[l] ?? (Object.keys(paths).length ? undefined : internalPath)]));
  const languages: Record<string, string> = {};
  for (const l of LOCALES) {
    const path = versions[l];
    if (path) languages[l] = absoluteUrl(path, l);
  }
  const defaultPath = versions.es ?? versions[locale];
  if (defaultPath) languages['x-default'] = absoluteUrl(defaultPath, versions.es ? 'es' : locale);
  const url = absoluteUrl(versions[locale] ?? internalPath, locale);

  return {
    // `types` se repite aquí porque el `alternates` de una página reemplaza al del layout.
    alternates: {
      canonical: url,
      languages,
      types: { 'application/rss+xml': [{ url: absoluteUrl('/feed.xml', locale), title: `${SITE.name} · ${SITE.brand} (RSS)` }] },
    },
    openGraph: {
      url,
      siteName: `${SITE.name} · ${SITE.brand}`,
      type: 'website',
      locale: OG_LOCALE[locale],
      alternateLocale: LOCALES.filter((l) => l !== locale && versions[l]).map((l) => OG_LOCALE[l]),
      images: DEFAULT_OG_IMAGES,
    },
    twitter: { card: 'summary_large_image', images: DEFAULT_OG_IMAGES.map((i) => i.url) },
  };
}
