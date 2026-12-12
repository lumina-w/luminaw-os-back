import { NextRequest, NextResponse } from 'next/server';

import { getLocale } from '@/i18n/server';
import { rateLimitedResponse } from '@/lib/api';
import { db } from '@/lib/db';
import { categoryName } from '@/lib/posts';
import { clientIp, LIMITS, rulesFor } from '@/lib/rate-limit';
import { searchWhere } from '@/lib/search';

export async function GET(request: NextRequest) {
  const limited = await rateLimitedResponse(rulesFor('search', LIMITS.search, { ip: clientIp(request.headers) }));
  if (limited) return limited;

  const locale = await getLocale();
  const q = (request.nextUrl.searchParams.get('q') ?? '').slice(0, 100);
  const limit = Math.min(Number(request.nextUrl.searchParams.get('limit')) || 8, 20);

  // Solo posts del idioma del request: el slug es único por idioma.
  const posts = await db.post.findMany({
    where: { ...searchWhere(q), lang: locale },
    orderBy: { publishedAt: 'desc' },
    take: q.trim() ? limit : 6,
    select: { slug: true, title: true, category: true },
  });

  return NextResponse.json(
    posts.map((p) => ({ slug: p.slug, title: p.title, categoryName: categoryName(p.category, locale) })),
  );
}
