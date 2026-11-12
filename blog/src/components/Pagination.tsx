'use client';

import Link, { useT } from '@/i18n/client';
import { fmt } from '@/i18n/format';
import { pageHref } from '@/lib/pagination';

type Props = {
  basePath: string;
  /** Otros query params a conservar (filtro, orden, búsqueda). */
  params?: Record<string, string | undefined>;
  page: number;
  totalPages: number;
};

/** Anterior / Siguiente con links reales: funciona sin JavaScript y los buscadores siguen las páginas. */
export function Pagination({ basePath, params = {}, page, totalPages }: Props) {
  const t = useT().home.pagination;
  if (totalPages <= 1) return null;
  return (
    <nav className="pagination" aria-label={t.aria}>
      {page > 1 ? (
        <Link className="btn-secondary btn-sm" rel="prev" href={pageHref(basePath, params, page - 1)}>
          {t.prev}
        </Link>
      ) : (
        <span className="btn-secondary btn-sm is-disabled" aria-disabled="true">
          {t.prev}
        </span>
      )}
      <span className="pagination__info" aria-current="page">
        {fmt(t.info, { page, total: totalPages })}
      </span>
      {page < totalPages ? (
        <Link className="btn-secondary btn-sm" rel="next" href={pageHref(basePath, params, page + 1)}>
          {t.next}
        </Link>
      ) : (
        <span className="btn-secondary btn-sm is-disabled" aria-disabled="true">
          {t.next}
        </span>
      )}
    </nav>
  );
}
