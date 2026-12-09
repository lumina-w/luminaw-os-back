'use client';

import { useEffect, useState } from 'react';

/** Seconds left until a moment (epoch milliseconds), ticking once a second; 0 without one. */
export function useSecondsUntil(moment: number | null | undefined): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (moment == null) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [moment]);
  return moment == null ? 0 : Math.max(0, Math.ceil((moment - now) / 1000));
}
