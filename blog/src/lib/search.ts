import type { Prisma } from '@prisma/client';

import { publishedWhere } from '@/lib/posts';

/** Condición de búsqueda compartida por el overlay (⌘K) y la página /search. */
export function searchWhere(query: string): Prisma.PostWhereInput {
  const q = query.trim();
  if (!q) return publishedWhere;
  const capitalized = q.charAt(0).toUpperCase() + q.slice(1);
  return {
    ...publishedWhere,
    OR: [
      { title: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { body: { contains: q, mode: 'insensitive' } },
      { tags: { hasSome: [q, q.toLowerCase(), capitalized] } },
      { author: { name: { contains: q, mode: 'insensitive' } } },
    ],
  };
}
