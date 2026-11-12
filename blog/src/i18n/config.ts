export const LOCALES = ['es', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'es';

/** Cookie con el idioma elegido o detectado. La escribe el middleware y el selector de idioma. */
export const LOCALE_COOKIE = 'lang';
/** Cabeceras que el middleware agrega al request reescrito. */
export const LOCALE_HEADER = 'x-lang';
export const PATH_HEADER = 'x-internal-path';

export const OG_LOCALE: Record<Locale, string> = { es: 'es_CO', en: 'en_US' };
export const LOCALE_LABEL: Record<Locale, string> = { es: 'Español', en: 'English' };

export function isLocale(value: unknown): value is Locale {
  return value === 'es' || value === 'en';
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'es' ? 'en' : 'es';
}

/** Idioma preferido de una cabecera `Accept-Language`; español si no pide ninguno de los dos. */
export function pickLocale(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE;
  const ranked = header
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';');
      const q = Number(params.find((p) => p.trim().startsWith('q='))?.split('=')[1] ?? 1);
      return { primary: tag.trim().toLowerCase().split('-')[0], q: Number.isFinite(q) ? q : 0, index };
    })
    .filter((item) => item.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return ranked.find((item) => isLocale(item.primary))?.primary as Locale | undefined ?? DEFAULT_LOCALE;
}
