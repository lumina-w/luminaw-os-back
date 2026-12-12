/** Posts por página en el home y en las categorías. */
export const PAGE_SIZE = 12;

/** Número de página de un query param: entero >= 1, o 1 si no es válido. */
export function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? Math.min(n, 10_000) : 1;
}

export type PageInfo = {
  page: number;
  totalPages: number;
  skip: number;
  take: number;
  /** La página pedida no existe (mayor que la última). */
  outOfRange: boolean;
};

/** Calcula la página efectiva (acotada a la última) y el offset para Prisma. */
export function paginate(total: number, requestedPage: number, perPage: number = PAGE_SIZE): PageInfo {
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  return { page, totalPages, skip: (page - 1) * perPage, take: perPage, outOfRange: requestedPage > totalPages };
}

/** `/ruta?a=b&page=2`; la página 1 no lleva `page` y los params vacíos se omiten. */
export function pageHref(basePath: string, params: Record<string, string | undefined>, page: number): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  if (page > 1) query.set('page', String(page));
  const qs = query.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
