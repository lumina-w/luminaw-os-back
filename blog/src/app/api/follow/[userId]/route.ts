import { NextRequest, NextResponse } from 'next/server';

import { fmt } from '@/i18n/format';
import { getT } from '@/i18n/server';
import { apiUser, jsonError, rateLimitedResponse, rejectCrossOrigin } from '@/lib/api';
import { sendFollowNotification } from '@/lib/brevo';
import { localeOf } from '@/lib/comments';
import { db } from '@/lib/db';
import { notify } from '@/lib/notify';
import { LIMITS, rulesFor } from '@/lib/rate-limit';

type Params = { params: Promise<{ userId: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  const crossOrigin = await rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  const limited = await rateLimitedResponse(rulesFor('follow', LIMITS.follow, { userId: user.id }));
  if (limited) return limited;

  const { t } = await getT();
  const { userId } = await params;
  if (userId === user.id) return jsonError(t.post.errors.cannotFollowSelf, 400);

  const target = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, locale: true } });
  if (!target) return jsonError(t.post.errors.userNotFound, 404);

  const existing = await db.follow.findUnique({
    where: { followerId_followingId: { followerId: user.id, followingId: userId } },
  });
  if (existing) return NextResponse.json({ ok: true });

  const follow = await db.follow.create({ data: { followerId: user.id, followingId: userId } });
  await notify({
    userIds: [userId],
    actorId: user.id,
    type: 'follow',
    referenceId: follow.id,
    message: (nt) => fmt(nt.follow, { name: user.name }),
    link: `/profile/${user.username}`,
  });
  await sendFollowNotification({
    to: target.email,
    followerName: user.name,
    followerUsername: user.username,
    locale: localeOf(target.locale),
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const crossOrigin = await rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  const limited = await rateLimitedResponse(rulesFor('remove', LIMITS.remove, { userId: user.id }));
  if (limited) return limited;

  const { userId } = await params;
  await db.follow.deleteMany({ where: { followerId: user.id, followingId: userId } });
  return NextResponse.json({ ok: true });
}
