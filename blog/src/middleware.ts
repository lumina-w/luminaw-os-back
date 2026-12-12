import { NextResponse, type NextRequest } from 'next/server';

import { isLocale, LOCALE_COOKIE, LOCALE_HEADER, PATH_HEADER, pickLocale } from '@/i18n/config';
import { autoRedirectLocale } from '@/i18n/detect';
import { parsePublicPath, toPublicPath } from '@/i18n/paths';
import { buildCsp, generateNonce } from '@/lib/security-headers';

// Páginas del blog (no `/api`, `/_next` ni archivos con extensión; `feed.xml` sí).
export const config = { matcher: ['/((?!api|_next|brand|images|videos|icons|.*\\..*).*)', '/feed.xml', '/en/feed.xml'] };

const ONE_YEAR = 60 * 60 * 24 * 365;

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const parsed = parsePublicPath(pathname);
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  const cookieLocale = isLocale(saved) ? saved : undefined;

  const redirectTo = (path: string, locale: 'es' | 'en') => {
    const url = request.nextUrl.clone();
    const target = new URL(path, request.url);
    url.pathname = target.pathname;
    url.search = target.search;
    const response = NextResponse.redirect(url, 308);
    response.cookies.set(LOCALE_COOKIE, locale, { path: '/', maxAge: ONE_YEAR, sameSite: 'lax' });
    return response;
  };

  // URL anterior a los idiomas (`/posts/x`, `/category/ai`): al equivalente en el idioma de la persona.
  if (parsed.legacy) {
    const locale = cookieLocale ?? pickLocale(request.headers.get('accept-language'));
    return redirectTo(toPublicPath(parsed.internal, locale) + search, locale);
  }

  // Primera visita, sin idioma elegido, a cualquier página: según el idioma del navegador.
  const target = autoRedirectLocale({
    method: request.method,
    headers: request.headers,
    hasLocaleCookie: Boolean(cookieLocale),
    pathLocale: parsed.locale,
  });
  if (target) {
    // El slug de un post cambia con el idioma: la base decide a cuál ir.
    const post = parsed.internal.match(/^\/posts\/([^/]+)\/?$/);
    const destination = post
      ? `/api/locale?to=${target}&from=${parsed.locale}&slug=${encodeURIComponent(decodeURIComponent(post[1]))}`
      : toPublicPath(parsed.internal, target) + search;
    const url = new URL(destination, request.url);
    const response = NextResponse.redirect(url, 307);
    response.cookies.set(LOCALE_COOKIE, target, { path: '/', maxAge: ONE_YEAR, sameSite: 'lax' });
    return response;
  }

  // CSP con nonce por request. Next lee el nonce de la CSP del *request* para
  // marcar sus propios scripts; la misma política sale en la respuesta. El
  // feed XML no es una página, pero la política cerrada le sienta igual.
  const nonce = generateNonce();
  const csp = buildCsp({
    nonce,
    dev: process.env.NODE_ENV !== 'production',
    preview: process.env.VERCEL_ENV === 'preview',
  });

  const headers = new Headers(request.headers);
  headers.set(LOCALE_HEADER, parsed.locale);
  headers.set(PATH_HEADER, parsed.internal);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);

  const url = request.nextUrl.clone();
  url.pathname = parsed.internal;
  const response = NextResponse.rewrite(url, { request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  if (cookieLocale !== parsed.locale) {
    response.cookies.set(LOCALE_COOKIE, parsed.locale, { path: '/', maxAge: ONE_YEAR, sameSite: 'lax' });
  }
  return response;
}
