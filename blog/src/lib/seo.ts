/**
 * Piezas puras de SEO y GEO: datos estructurados (schema.org), reglas de
 * robots y utilidades de fechas. No dependen de Next ni de la base para poder
 * probarse con vitest; quien las llama pasa las URLs ya absolutas.
 */

type Json = Record<string, unknown>;

export const SCHEMA_CONTEXT = 'https://schema.org';

/** Idioma BCP 47 de cada versión del blog (el mismo de `<html lang>` y del feed). */
export const IN_LANGUAGE = { es: 'es-CO', en: 'en' } as const;

/** `@id` estables para enlazar los nodos entre sí. */
export function entityIds(siteUrl: string, mainSite: string) {
  return { organization: `${mainSite}/#organization`, website: `${siteUrl}/#website` };
}

/** Recorta una descripción a `max` caracteres, sin partir palabras y con puntos suspensivos. */
export function truncateDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:]+$/, '')}…`;
}

/** La fecha más reciente de una lista (ignora `null`/`undefined`); `undefined` si no hay ninguna. */
export function latestDate(dates: Iterable<Date | null | undefined>): Date | undefined {
  let latest: Date | undefined;
  for (const date of dates) {
    if (date && (!latest || date > latest)) latest = date;
  }
  return latest;
}

/** ¿Se editó el contenido de forma visible después de publicarse? (más de un día de diferencia). */
export function wasUpdated(published: Date | string | null | undefined, updated: Date | string): boolean {
  if (!published) return false;
  return new Date(updated).getTime() - new Date(published).getTime() > 24 * 60 * 60 * 1000;
}

export function organizationJsonLd(input: {
  siteUrl: string;
  mainSite: string;
  name: string;
  description: string;
  logoUrl: string;
  email?: string;
  sameAs?: string[];
}): Json {
  const { organization } = entityIds(input.siteUrl, input.mainSite);
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Organization',
    '@id': organization,
    name: input.name,
    url: input.mainSite,
    description: input.description,
    logo: { '@type': 'ImageObject', url: input.logoUrl },
    ...(input.email && { email: input.email }),
    ...(input.sameAs && input.sameAs.length > 0 && { sameAs: input.sameAs }),
  };
}

export function websiteJsonLd(input: {
  siteUrl: string;
  mainSite: string;
  name: string;
  description: string;
  url: string;
  inLanguage: string;
  /** URL de búsqueda con `{search_term_string}` donde va la consulta. */
  searchTemplate: string;
}): Json {
  const ids = entityIds(input.siteUrl, input.mainSite);
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'WebSite',
    '@id': ids.website,
    name: input.name,
    description: input.description,
    url: input.url,
    inLanguage: input.inLanguage,
    publisher: { '@id': ids.organization },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: input.searchTemplate },
      'query-input': 'required name=search_term_string',
    },
  };
}

export type Crumb = { name: string; url: string };

/** BreadcrumbList; la última migaja es la página actual. */
export function breadcrumbJsonLd(crumbs: Crumb[]): Json {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}

export function blogPostingJsonLd(input: {
  siteUrl: string;
  mainSite: string;
  url: string;
  headline: string;
  description: string;
  inLanguage: string;
  datePublished: string;
  dateModified: string;
  image: string;
  articleSection: string;
  keywords?: string[];
  wordCount?: number;
  author: { name: string; url: string };
  blogUrl: string;
  publisherName: string;
  logoUrl: string;
  /** Versión en el otro idioma, si existe. `original` indica si esta página es la traducción. */
  translation?: { url: string; inLanguage: string; isTranslation: boolean };
}): Json {
  const ids = entityIds(input.siteUrl, input.mainSite);
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'BlogPosting',
    '@id': `${input.url}#article`,
    headline: input.headline,
    description: input.description,
    inLanguage: input.inLanguage,
    url: input.url,
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    articleSection: input.articleSection,
    ...(input.keywords && input.keywords.length > 0 && { keywords: input.keywords.join(', ') }),
    ...(input.wordCount && { wordCount: input.wordCount }),
    image: input.image,
    mainEntityOfPage: { '@type': 'WebPage', '@id': input.url },
    isPartOf: { '@type': 'Blog', '@id': input.blogUrl, url: input.blogUrl },
    author: { '@type': 'Person', name: input.author.name, url: input.author.url },
    publisher: {
      '@type': 'Organization',
      '@id': ids.organization,
      name: input.publisherName,
      url: input.mainSite,
      logo: { '@type': 'ImageObject', url: input.logoUrl },
    },
    ...(input.translation && {
      [input.translation.isTranslation ? 'translationOfWork' : 'workTranslation']: {
        '@type': 'BlogPosting',
        inLanguage: input.translation.inLanguage,
        url: input.translation.url,
      },
    }),
  };
}

export function blogJsonLd(input: {
  siteUrl: string;
  mainSite: string;
  name: string;
  description: string;
  url: string;
  inLanguage: string;
}): Json {
  const ids = entityIds(input.siteUrl, input.mainSite);
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Blog',
    '@id': input.url,
    name: input.name,
    description: input.description,
    url: input.url,
    inLanguage: input.inLanguage,
    isPartOf: { '@id': ids.website },
    publisher: { '@id': ids.organization },
  };
}

export function collectionPageJsonLd(input: {
  url: string;
  name: string;
  description: string;
  inLanguage: string;
  websiteId: string;
}): Json {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'CollectionPage',
    '@id': `${input.url}#collection`,
    url: input.url,
    name: input.name,
    description: input.description,
    inLanguage: input.inLanguage,
    isPartOf: { '@id': input.websiteId },
  };
}

export function profilePageJsonLd(input: {
  url: string;
  inLanguage: string;
  name: string;
  description?: string | null;
  jobTitle?: string | null;
  image?: string | null;
  sameAs?: string[];
  dateCreated?: string;
}): Json {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'ProfilePage',
    url: input.url,
    inLanguage: input.inLanguage,
    ...(input.dateCreated && { dateCreated: input.dateCreated }),
    mainEntity: {
      '@type': 'Person',
      '@id': `${input.url}#person`,
      name: input.name,
      url: input.url,
      ...(input.description && { description: input.description }),
      ...(input.jobTitle && { jobTitle: input.jobTitle }),
      ...(input.image && { image: input.image }),
      ...(input.sameAs && input.sameAs.length > 0 && { sameAs: input.sameAs }),
    },
  };
}

/** Solo URLs https absolutas pueden ir como `image`/`sameAs` en datos estructurados. */
export function httpsUrlOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Crawlers de IA con política explícita: el contenido público se puede leer,
 * indexar y citar; las rutas privadas, no. Cada regla repite el `disallow`
 * porque un grupo con nombre propio ignora al de `*`.
 */
export const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'anthropic-ai',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'Meta-ExternalAgent',
  'Amazonbot',
  'CCBot',
  'cohere-ai',
  'DuckAssistBot',
  'MistralAI-User',
] as const;

export type RobotsRule = { userAgent: string | string[]; allow?: string | string[]; disallow?: string | string[] };

export function buildRobotsRules(disallow: string[]): RobotsRule[] {
  return [
    { userAgent: '*', allow: '/', disallow },
    { userAgent: [...AI_CRAWLERS], allow: '/', disallow },
  ];
}
