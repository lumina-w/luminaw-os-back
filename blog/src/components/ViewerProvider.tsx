'use client';

import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { useLocalizedRouter } from '@/i18n/client';

type ViewerState = {
  loggedIn: boolean;
  userId: string | null;
  isAdmin: boolean;
  bookmarks: Set<string>;
  likes: Set<string>;
  toggleBookmark: (postId: string) => void;
  toggleLike: (postId: string) => void;
  /** Manda a iniciar sesión y vuelve a la página actual. */
  requireLogin: () => void;
};

const ViewerContext = createContext<ViewerState | null>(null);

type Props = {
  userId: string | null;
  isAdmin: boolean;
  bookmarks: string[];
  likes: string[];
  children: ReactNode;
};

export function ViewerProvider({ userId, isAdmin, bookmarks, likes, children }: Props) {
  const router = useLocalizedRouter();
  const pathname = usePathname();
  const [bookmarkSet, setBookmarkSet] = useState(() => new Set(bookmarks));
  const [likeSet, setLikeSet] = useState(() => new Set(likes));

  const requireLogin = useCallback(() => {
    router.push(`/auth/signin?callbackUrl=${encodeURIComponent(pathname)}`);
  }, [router, pathname]);

  const toggle = useCallback(
    (
      endpoint: string,
      postId: string,
      set: Set<string>,
      update: (fn: (s: Set<string>) => Set<string>) => void,
    ) => {
      if (!userId) return requireLogin();
      const active = set.has(postId);
      const flip = (s: Set<string>) => {
        const next = new Set(s);
        if (next.has(postId)) next.delete(postId);
        else next.add(postId);
        return next;
      };
      update(flip);
      fetch(endpoint, {
        method: active ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId }),
      })
        .then((res) => {
          if (!res.ok) update(flip);
        })
        .catch(() => update(flip));
    },
    [userId, requireLogin],
  );

  const value = useMemo<ViewerState>(
    () => ({
      loggedIn: Boolean(userId),
      userId,
      isAdmin,
      bookmarks: bookmarkSet,
      likes: likeSet,
      toggleBookmark: (postId) => toggle('/api/favorites', postId, bookmarkSet, setBookmarkSet),
      toggleLike: (postId) => toggle('/api/likes', postId, likeSet, setLikeSet),
      requireLogin,
    }),
    [userId, isAdmin, bookmarkSet, likeSet, toggle, requireLogin],
  );

  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>;
}

export function useViewer(): ViewerState {
  const ctx = useContext(ViewerContext);
  if (!ctx) throw new Error('useViewer fuera de ViewerProvider');
  return ctx;
}
