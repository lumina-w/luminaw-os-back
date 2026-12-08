import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { SITE_URL } from '@/lib/site';

import { isLocale, LOCALE_COOKIE, LOCALE_HEADER, PATH_HEADER, pickLocale, type Locale } from '@/i18n/config';
import { messages, type Messages } from '@/i18n/messages';
import { toPublicPath } from '@/i18n/paths';

/**
 * Idioma del request. Las páginas lo reciben del middleware (cabecera); las
 * rutas `/api` y las server actions caen a la cookie y a `Accept-Language`.
 */
export async function getLocale(): Promise<Locale> {
  const h = await headers();
  const fromHeader = h.get(LOCALE_HEADER);
  if (isLocale(fromHeader)) return fromHeader;
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(fromCookie)) return fromCookie;
  return pickLocale(h.get('accept-language'));
}

/** Ruta interna de la página que se está sirviendo (`/posts/x`). */
export async function getInternalPath(): Promise<string> {
  return (await headers()).get(PATH_HEADER) ?? '/';
}

/** Diccionario completo del idioma del request. */
export async function getT(): Promise<{ t: Messages; locale: Locale }> {
  const locale = await getLocale();
  return { t: messages[locale], locale };
}

/** `redirect()` a una ruta interna, ya localizada al idioma del request. */
export async function redirectTo(internalPath: string): Promise<never> {
  return redirect(toPublicPath(internalPath, await getLocale()));
}

/** URL absoluta pública de una ruta interna en un idioma. */
export function absoluteUrl(internalPath: string, locale: Locale): string {
  const path = toPublicPath(internalPath, locale);
  return path === '/' ? SITE_URL : `${SITE_URL}${path}`;
}
