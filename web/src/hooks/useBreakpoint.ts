import { useSyncExternalStore } from 'react';

type Breakpoint = 'sm' | 'md' | 'lg' | 'xl';

// Reads the WUI breakpoint token so layout switches stay in step with the design system.
function query(breakpoint: Breakpoint) {
  const width = getComputedStyle(document.documentElement)
    .getPropertyValue(`--w-breakpoint-${breakpoint}`)
    .trim();
  return `(min-width: ${width})`;
}

/** True while the viewport is at least as wide as the given WUI breakpoint. */
export function useBreakpoint(breakpoint: Breakpoint): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query(breakpoint));
      media.addEventListener?.('change', onChange);
      return () => media.removeEventListener?.('change', onChange);
    },
    () => window.matchMedia(query(breakpoint)).matches,
    () => true,
  );
}
