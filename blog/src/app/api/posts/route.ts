import { NextRequest, NextResponse } from 'next/server';

import { getT } from '@/i18n/server';
import { apiUser, jsonError, rateLimitedResponse, readJson, rejectCrossOrigin } from '@/lib/api';
import { paginate, parsePage } from '@/lib/pagination';
import { countPublishedPosts, getPublishedPosts } from '@/lib/posts';
import { parseAction, parsePostInput } from '@/lib/post-input';
import { createPost } from '@/lib/post-write';
import { LIMITS, rulesFor } from '@/lib/rate-limit';

/** Posts publicados en el idioma del request, 12 por página (`?page=`). El total va en `X-Total-Count`. */
export async function GET(request: NextRequest) {
  const { locale } = await getT();
  const total = await countPublishedPosts(locale);
  const { skip, take } = paginate(total, parsePage(request.nextUrl.searchParams.get('page') ?? undefined));
  const posts = await getPublishedPosts(locale, {}, { skip, take });
  return NextResponse.json(posts, { headers: { 'X-Total-Count': String(total) } });
}

/** Crea un post. Cualquier cuenta puede; solo admin publica sin revisión. */
export async function POST(request: NextRequest) {
  const crossOrigin = await rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const { t, locale } = await getT();
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  const limited = await rateLimitedResponse(rulesFor('post', LIMITS.post, { userId: user.id }));
  if (limited) return limited;

  const raw = await readJson<Record<string, unknown>>(request);
  const action = parseAction(raw.action, user);
  if (!action) return jsonError(t.editor.api.invalidAction, 400);
  const { data, error } = parsePostInput(raw, locale, t.editor.errors, action);
  if (!data) return jsonError(error ?? t.api.invalidData, 400);

  const post = await createPost(user, data, action);
  return NextResponse.json({ id: post.id, slug: post.slug, status: post.status }, { status: 201 });
}
