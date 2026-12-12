'use client';

import { useEffect, useState } from 'react';

import { IconHash } from '@/components/icons';
import { useT } from '@/i18n/client';
import type { TocItem } from '@/lib/markdown';

export function Toc({ items }: { items: TocItem[] }) {
  const t = useT().post.article;
  const [activeId, setActiveId] = useState<string | null>(null);

  // Scrollspy: el primer encabezado visible en la franja superior.
  useEffect(() => {
    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (headings.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => (a.target as HTMLElement).offsetTop - (b.target as HTMLElement).offsetTop);
        if (visible.length) setActiveId(visible[0].target.id);
      },
      { rootMargin: '-100px 0px -65% 0px', threshold: 0 },
    );
    headings.forEach((h) => obs.observe(h));
    return () => obs.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <nav className="toc" aria-label={t.tocLabel}>
      <div className="toc__label">
        <IconHash size={12} stroke={2} /> {t.tocLabel}
      </div>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className={`${item.level === 3 ? 'lvl-3' : ''} ${activeId === item.id ? 'active' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                const el = document.getElementById(item.id);
                if (el) {
                  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
                  history.replaceState(null, '', `#${item.id}`);
                }
              }}
            >
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
