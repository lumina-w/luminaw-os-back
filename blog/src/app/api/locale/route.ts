import { NextResponse, type NextRequest } from 'next/server';

import { isLocale, LOCALE_COOKIE } from '@/i18n/config';
import { toPublicPath } from '@/i18n/paths';
import { db } from '@/lib/db';
import { versionsOf } from '@/lib/translations';

const SLUG_RE = /^[\p{L}\p{N}-]{1,120}$/u;

/**
 * Lleva a un post a su versión en otro idioma. El slug de un post cambia con el
 * idioma, así que el middleware (que no toca la base) delega aquí la
 * redirección por idioma del navegador. Si el post no tiene esa versión, se
 * queda en la actual. Guarda el idioma en la cookie en los dos casos.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const to = searchParams.get('to');
  const from = searchParams.get('from');
  const slug = searchParams.get('slug') ?? '';
  if (!isLocale(to) || !isLocale(from) || !SLUG_RE.test(slug)) {
    return NextResponse.json({ error: 'Invalid parameters' }, { status: 400 });
  }

  const post = await db.post.findUnique({
    where: { lang_slug: { lang: from, slug } },
    select: { id: true, translationOfId: true },
  });
  const versions = post ? await versionsOf(post) : [];
  const target = versions.find((v) => v.lang === to && v.status === 'published');
  const location = toPublicPath(`/posts/${target ? target.slug : slug}`, target ? to : from);

  const response = NextResponse.redirect(new URL(location, request.url), 307);
  response.cookies.set(LOCALE_COOKIE, to, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  return response;
}
