'use client';

import { useState } from 'react';

import { IconUserCheck, IconUserPlus } from '@/components/icons';
import { useViewer } from '@/components/ViewerProvider';
import { useT } from '@/i18n/client';

export function FollowButton({ userId, initialFollowing }: { userId: string; initialFollowing: boolean }) {
  const viewer = useViewer();
  const t = useT().post.follow;
  const [following, setFollowing] = useState(initialFollowing);
  const [pending, setPending] = useState(false);

  async function toggle() {
    if (!viewer.loggedIn) return viewer.requireLogin();
    setPending(true);
    const next = !following;
    setFollowing(next);
    const res = await fetch(`/api/follow/${userId}`, { method: next ? 'POST' : 'DELETE' }).catch(() => null);
    if (!res?.ok) setFollowing(!next);
    setPending(false);
  }

  return (
    <button className={`icon-btn ${following ? 'active' : ''}`} onClick={toggle} disabled={pending} aria-pressed={following}>
      {following ? <IconUserCheck size={14} /> : <IconUserPlus size={14} />} {following ? t.following : t.follow}
    </button>
  );
}
