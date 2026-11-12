'use client';

import { useEffect, useState } from 'react';

import { IconSearch } from '@/components/icons';
import { useLocalizedRouter, useT } from '@/i18n/client';

/** Barra de /search: actualiza ?q= mientras se escribe. */
export function SearchBar({ initialQuery }: { initialQuery: string }) {
  const router = useLocalizedRouter();
  const ts = useT().home.search;
  const [q, setQ] = useState(initialQuery);

  useEffect(() => {
    if (q === initialQuery) return;
    const t = setTimeout(() => {
      router.replace(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/search', { scroll: false });
    }, 250);
    return () => clearTimeout(t);
  }, [q, initialQuery, router]);

  return (
    <div className="search-page__bar">
      <IconSearch size={18} />
      <input
        autoFocus
        type="text"
        placeholder={ts.placeholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label={ts.aria}
      />
    </div>
  );
}
