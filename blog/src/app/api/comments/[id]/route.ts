import { NextRequest, NextResponse } from 'next/server';

import { apiUser, jsonError, rateLimitedResponse, rejectCrossOrigin } from '@/lib/api';
import { getT } from '@/i18n/server';
import { db } from '@/lib/db';
import { LIMITS, rulesFor } from '@/lib/rate-limit';

/** Borra un comentario (y sus respuestas, por cascada). Autor o admin. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const crossOrigin = await rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  const limited = await rateLimitedResponse(rulesFor('remove', LIMITS.remove, { userId: user.id }));
  if (limited) return limited;

  const { t } = await getT();
  const { id } = await params;
  const comment = await db.comment.findUnique({ where: { id }, select: { authorId: true } });
  if (!comment) return jsonError(t.post.errors.commentNotFound, 404);
  if (comment.authorId !== user.id && !user.isAdmin) return jsonError(t.post.errors.cannotDeleteComment, 403);

  await db.comment.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
