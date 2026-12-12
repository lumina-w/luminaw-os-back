'use client';

import { useEffect, useSyncExternalStore } from 'react';

import type { Locale } from '@/i18n/config';

type Links = Partial<Record<Locale, string>>;

let current: Links | null = null;
const listeners = new Set<() => void>();

function set(next: Links | null) {
  current = next;
  listeners.forEach((l) => l());
}

/**
 * Una página cuyo equivalente en el otro idioma no sigue la regla general (un
 * post, con slug distinto en cada idioma) lo declara aquí; el selector de
 * idioma del nav lo usa en vez de traducir la ruta. Rutas públicas completas.
 */
export function AlternateLinks({ links }: { links: Links }) {
  const key = JSON.stringify(links);
  useEffect(() => {
    set(JSON.parse(key) as Links);
    return () => set(null);
  }, [key]);
  return null;
}

export function useAlternates(): Links | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => null,
  );
}
