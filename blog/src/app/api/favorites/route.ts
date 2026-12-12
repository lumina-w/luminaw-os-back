import { NextRequest, NextResponse } from 'next/server';

import { fmt } from '@/i18n/format';
import { getT } from '@/i18n/server';
import { apiUser, jsonError, rateLimitedResponse, readJson, rejectCrossOrigin } from '@/lib/api';
import { sendFavoriteNotification } from '@/lib/brevo';
import { localeOf, localizedPost } from '@/lib/comments';
import { db } from '@/lib/db';
import { notify } from '@/lib/notify';
import { LIMITS, rulesFor } from '@/lib/rate-limit';
import { interactionId } from '@/lib/translations';

export async function POST(request: NextRequest) {
  const crossOrigin = await rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  const limited = await rateLimitedResponse(rulesFor('favorite', LIMITS.favorite, { userId: user.id }));
  if (limited) return limited;

  const { t } = await getT();
  const { postId: requestedId } = await readJson<{ postId: string }>(request);
  if (typeof requestedId !== 'string') return jsonError(t.post.errors.missingPost, 400);
  const post = await db.post.findUnique({
    where: { id: requestedId },
    include: { author: { select: { email: true, locale: true } } },
  });
  if (!post || post.status !== 'published') return jsonError(t.post.errors.postNotFound, 404);
  // Los guardados viven en el post original, se pida la versión que se pida.
  const postId = interactionId(post);

  const existing = await db.favorite.findUnique({ where: { userId_postId: { userId: user.id, postId } } });
  if (existing) return NextResponse.json({ ok: true });

  const favorite = await db.favorite.create({ data: { postId, userId: user.id } });
  const localized = await localizedPost(post);
  await notify({
    userIds: [post.authorId],
    actorId: user.id,
    type: 'favorite',
    referenceId: favorite.id,
    message: (nt, locale) => fmt(nt.favorite, { name: user.name, title: localized.title(locale) }),
    link: (locale) => localized.path(locale),
  });
  if (post.authorId !== user.id) {
    const locale = localeOf(post.author.locale);
    await sendFavoriteNotification({
      to: post.author.email,
      fanName: user.name,
      postSlug: localized.slug(locale),
      postTitle: localized.title(locale),
      locale,
    });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const crossOrigin = await rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  const limited = await rateLimitedResponse(rulesFor('remove', LIMITS.remove, { userId: user.id }));
  if (limited) return limited;

  const { t } = await getT();
  const { postId: requestedId } = await readJson<{ postId: string }>(request);
  if (typeof requestedId !== 'string') return jsonError(t.post.errors.missingPost, 400);
  const post = await db.post.findUnique({ where: { id: requestedId }, select: { id: true, translationOfId: true } });
  const postId = post ? interactionId(post) : requestedId;
  await db.favorite.deleteMany({ where: { userId: user.id, postId } });
  return NextResponse.json({ ok: true });
}
