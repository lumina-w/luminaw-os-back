import { NextRequest, NextResponse } from 'next/server';

import { fmt } from '@/i18n/format';
import { getT } from '@/i18n/server';
import { apiUser, jsonError, rateLimitedResponse, readJson, rejectCrossOrigin } from '@/lib/api';
import { notifyCommentHeld, notifyCommentPublished } from '@/lib/comments';
import { MAX_COMMENT_LENGTH } from '@/lib/constants';
import { db } from '@/lib/db';
import { initials } from '@/lib/format';
import { moderateComment } from '@/lib/moderation';
import { LIMITS, rulesFor } from '@/lib/rate-limit';
import { interactionId } from '@/lib/translations';

export async function POST(request: NextRequest) {
  const crossOrigin = await rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  const limited = await rateLimitedResponse(rulesFor('comment', LIMITS.comment, { userId: user.id }));
  if (limited) return limited;

  const { t } = await getT();
  const { postId: requestedId, parentId, body } = await readJson<{ postId: string; parentId: string; body: string }>(request);
  const text = typeof body === 'string' ? body.trim() : '';
  if (typeof requestedId !== 'string' || !text) return jsonError(t.post.errors.commentEmpty, 400);
  if (text.length > MAX_COMMENT_LENGTH) {
    return jsonError(fmt(t.post.errors.commentTooLong, { max: MAX_COMMENT_LENGTH }), 400);
  }

  const post = await db.post.findUnique({
    where: { id: requestedId },
    select: { id: true, translationOfId: true, title: true, status: true },
  });
  if (!post || post.status !== 'published') return jsonError(t.post.errors.postNotFound, 404);
  // Los comentarios viven en el post original, se pida la versión que se pida.
  const postId = interactionId(post);

  const parent =
    typeof parentId === 'string' && parentId
      ? await db.comment.findUnique({
          where: { id: parentId },
          select: { id: true, postId: true, status: true },
        })
      : null;
  // Solo se responde a comentarios visibles: una respuesta publicada bajo un
  // comentario retenido quedaría huérfana en el hilo.
  if (parentId && (!parent || parent.postId !== postId || parent.status !== 'published')) {
    return jsonError(t.post.errors.parentNotFound, 400);
  }

  // La admin no se modera a sí misma.
  const moderation = user.isAdmin ? { status: 'published' as const, reason: null } : moderateComment(text);

  const comment = await db.comment.create({
    data: {
      postId,
      parentId: parent?.id ?? null,
      body: text,
      authorId: user.id,
      status: moderation.status,
      moderationReason: moderation.reason,
    },
    include: { author: { select: { id: true, username: true, name: true, avatar: true } } },
  });

  if (moderation.status === 'pending') {
    await notifyCommentHeld({
      commentId: comment.id,
      authorId: user.id,
      authorName: user.name,
      postTitle: post.title,
    });
  } else {
    await notifyCommentPublished(comment.id);
  }

  return NextResponse.json(
    {
      id: comment.id,
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
      parentId: comment.parentId,
      pending: moderation.status === 'pending',
      author: { ...comment.author, initials: initials(comment.author.name) },
      replies: [],
    },
    { status: moderation.status === 'pending' ? 202 : 201 },
  );
}
