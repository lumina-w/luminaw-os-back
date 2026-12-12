export const CATEGORIES = [
  {
    id: 'ia',
    slug: 'ai',
  },
  {
    id: 'producto',
    slug: 'product',
  },
  {
    id: 'diseno',
    slug: 'design',
  },
  {
    id: 'desarrollo',
    slug: 'development',
  },
  {
    id: 'seguridad',
    slug: 'security',
  },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];
export type CategorySlug = (typeof CATEGORIES)[number]['slug'];
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as CategoryId[];

export function getCategory(id: string): Category | undefined {
  return CATEGORIES.find((c) => c.id === id);
}

export function getCategoryBySlug(slug: string): Category | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

/** Category listing sort (`?sort=`); `recent` is the default. */
export const CATEGORY_SORTS = ['recent', 'popular', 'long-read'] as const;
export type CategorySort = (typeof CATEGORY_SORTS)[number];

export function parseCategorySort(value: string | undefined): CategorySort {
  return CATEGORY_SORTS.find((s) => s === value) ?? 'recent';
}

export function isCategoryId(id: string): id is CategoryId {
  return CATEGORY_IDS.includes(id as CategoryId);
}
