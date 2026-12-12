'use client';

import NextLink from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useMemo, type ComponentProps, type ReactNode } from 'react';

import type { Locale } from '@/i18n/config';
import type { ClientMessages } from '@/i18n/messages';
import { localizeHref, parsePublicPath, toPublicPath } from '@/i18n/paths';

const LocaleContext = createContext<{ locale: Locale; t: ClientMessages } | null>(null);

export function LocaleProvider({ locale, messages, children }: { locale: Locale; messages: ClientMessages; children: ReactNode }) {
  const value = useMemo(() => ({ locale, t: messages }), [locale, messages]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

function useLocaleContext() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale/useT necesitan <LocaleProvider>');
  return ctx;
}

export function useLocale(): Locale {
  return useLocaleContext().locale;
}

/** Diccionario del idioma actual (solo los namespaces de cliente). */
export function useT(): ClientMessages {
  return useLocaleContext().t;
}

/** Localiza una ruta interna (`/posts/x`) al idioma actual. */
export function useLocalizePath(): (href: string) => string {
  const locale = useLocale();
  return useCallback((href: string) => localizeHref(href, locale), [locale]);
}

/** Ruta interna de la página actual (sin `/en` y con segmentos en inglés). */
export function useInternalPathname(): string {
  return parsePublicPath(usePathname()).internal;
}

/** `next/link` que recibe rutas internas y las localiza al idioma actual. */
export default function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const locale = useLocale();
  const localized =
    typeof href === 'string'
      ? localizeHref(href, locale)
      : { ...href, pathname: href.pathname ? localizeHref(href.pathname, locale) : href.pathname };
  return <NextLink href={localized} {...props} />;
}

/** `useRouter` que localiza las rutas internas que recibe. */
export function useLocalizedRouter() {
  const router = useRouter();
  const localize = useLocalizePath();
  return useMemo(
    () => ({
      ...router,
      push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(localize(href), options),
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) => router.replace(localize(href), options),
      prefetch: (href: string) => router.prefetch(localize(href)),
    }),
    [router, localize],
  );
}

export { toPublicPath };
