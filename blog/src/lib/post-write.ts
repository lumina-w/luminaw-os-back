import { fmt } from '@/i18n/format';
import { db } from '@/lib/db';
import { notify } from '@/lib/notify';
import type { PostInput, WriteAction } from '@/lib/post-input';
import { adminUserIds, type CurrentUser } from '@/lib/session';
import { scheduleTranslationSync, uniqueSlug } from '@/lib/translations';

function statusFor(action: WriteAction) {
  return action === 'publish' ? 'published' : action === 'submit' ? 'pending' : 'draft';
}

async function notifyAdminsOfSubmission(user: CurrentUser, post: { id: string; title: string }) {
  await notify({
    userIds: await adminUserIds(),
    actorId: user.id,
    type: 'post_pending',
    referenceId: post.id,
    message: (t) => fmt(t.postPending, { name: user.name, title: post.title }),
    link: '/admin',
  });
}

export async function createPost(user: CurrentUser, input: PostInput, action: WriteAction) {
  const now = new Date();
  const status = statusFor(action);
  const post = await db.post.create({
    data: {
      ...input,
      slug: await uniqueSlug(input.title, input.lang),
      status,
      authorId: user.id,
      submittedAt: status === 'draft' ? null : now,
      reviewedAt: status === 'published' ? now : null,
      publishedAt: status === 'published' ? now : null,
    },
  });
  if (status === 'pending') await notifyAdminsOfSubmission(user, post);
  scheduleTranslationSync(post.id);
  return post;
}

export async function updatePost(
  user: CurrentUser,
  existing: { id: string; status: string; slug: string; publishedAt: Date | null },
  input: PostInput,
  action: WriteAction,
) {
  const now = new Date();
  const status = statusFor(action);
  // El slug se congela una vez publicado para no romper links compartidos.
  const slug = existing.publishedAt ? existing.slug : await uniqueSlug(input.title, input.lang, existing.id);
  const post = await db.post.update({
    where: { id: existing.id },
    data: {
      ...input,
      slug,
      status,
      reviewNote: status === 'draft' ? undefined : null,
      submittedAt: status === 'draft' ? undefined : now,
      reviewedAt: status === 'published' ? now : undefined,
      publishedAt: status === 'published' ? (existing.publishedAt ?? now) : undefined,
    },
  });
  if (status === 'pending') await notifyAdminsOfSubmission(user, post);
  scheduleTranslationSync(post.id);
  return post;
}
