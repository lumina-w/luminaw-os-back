import { NextRequest, NextResponse } from 'next/server';

import { getT } from '@/i18n/server';
import { apiUser, jsonError, rateLimitedResponse, readJson, rejectCrossOrigin } from '@/lib/api';
import { db } from '@/lib/db';
import { parseAction, parsePostInput } from '@/lib/post-input';
import { updatePost } from '@/lib/post-write';
import { LIMITS, rulesFor } from '@/lib/rate-limit';

type Params = { params: Promise<{ id: string }> };

/**
 * Una traducción no se edita ni se borra por su cuenta: la acción se aplica a
 * su original (de ahí la traducción se regenera o se borra en cascada).
 * Nunca se busca por `slug`: es único solo por idioma.
 */
async function findEditable(id: string) {
  const row = await db.post.findUnique({
    where: { id },
    select: { id: true, authorId: true, status: true, slug: true, lang: true, publishedAt: true, translationOfId: true },
  });
  if (!row?.translationOfId) return row;
  return db.post.findUnique({
    where: { id: row.translationOfId },
    select: { id: true, authorId: true, status: true, slug: true, lang: true, publishedAt: true, translationOfId: true },
  });
}

/**
 * Edita un post propio. Si no es admin, cualquier edición deja el post en
 * borrador o en revisión: un post publicado que se edita sale del aire hasta
 * que la admin apruebe los cambios.
 */
export async function PATCH(request: NextRequest, { params }: Params) {
  const crossOrigin = await rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  // Misma llave que la creación: crear y editar comparten el cupo.
  const limited = await rateLimitedResponse(rulesFor('post', LIMITS.post, { userId: user.id }));
  if (limited) return limited;

  const { t, locale } = await getT();
  const { id } = await params;
  const existing = await findEditable(id);
  if (!existing) return jsonError(t.editor.api.postNotFound, 404);
  if (existing.authorId !== user.id) return jsonError(t.editor.api.onlyAuthor, 403);

  const raw = await readJson<Record<string, unknown>>(request);
  const action = parseAction(raw.action, user);
  if (!action) return jsonError(t.editor.api.invalidAction, 400);
  // Una vez publicado, el slug se congela junto con su idioma (es único por idioma).
  const { data, error } = parsePostInput(
    existing.publishedAt ? { ...raw, lang: existing.lang } : raw,
    locale,
    t.editor.errors,
    action,
  );
  if (!data) return jsonError(error ?? t.editor.api.invalidData, 400);

  const post = await updatePost(user, existing, data, action);
  return NextResponse.json({ id: post.id, slug: post.slug, lang: post.lang, status: post.status });
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const crossOrigin = await rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  const limited = await rateLimitedResponse(rulesFor('remove', LIMITS.remove, { userId: user.id }));
  if (limited) return limited;

  const { t } = await getT();
  const { id } = await params;
  const post = await findEditable(id);
  if (!post) return jsonError(t.editor.api.postNotFound, 404);
  if (post.authorId !== user.id && !user.isAdmin) return jsonError(t.editor.api.cannotDelete, 403);

  // La traducción (si existe) se borra por la cascada de `translationOf`.
  await db.post.delete({ where: { id: post.id } });
  return NextResponse.json({ ok: true });
}
