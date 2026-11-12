'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Refresca los server components una vez (p. ej. el contador del nav). */
export function RefreshOnMount({ when }: { when: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (when) router.refresh();
  }, [when, router]);
  return null;
}
