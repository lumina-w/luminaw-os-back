'use client';

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';

import { IconCornerArrow, IconSearch } from '@/components/icons';
import Link, { useLocalizedRouter, useT } from '@/i18n/client';
import { fmt, pluralize } from '@/i18n/format';

type Result = { slug: string; title: string; categoryName: string };

function highlight(text: string, query: string) {
  const ql = query.trim().toLowerCase();
  const idx = ql ? text.toLowerCase().indexOf(ql) : -1;
  if (idx < 0) return text;
  return (
    <Fragment>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + ql.length)}</mark>
      {text.slice(idx + ql.length)}
    </Fragment>
  );
}

/**
 * Búsqueda del nav: en reposo solo se ve la lupa; con el mouse encima o con el
 * foco se expande sobre las categorías. Al salir el mouse y perder el foco,
 * vuelve a ser solo la lupa. Con el foco en el campo muestra resultados al
 * instante; Enter abre el primero o la página de búsqueda. ⌘K / Ctrl+K la enfoca.
 */
export function NavSearch() {
  const router = useLocalizedRouter();
  const t = useT().nav;
  const ts = t.searchOverlay;
  const tsPage = useT().home.search;
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const expanded = hover || focus;
  const ql = q.trim();

  // Al volver a ser solo la lupa se limpia el texto.
  useEffect(() => {
    if (!expanded) setQ('');
  }, [expanded]);

  // ⌘K / Ctrl+K enfoca el campo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setFocus(true);
        // El campo existe aunque esté oculto: se enfoca tras mostrarlo.
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Resultados con el foco en el campo (sin texto: los más recientes).
  useEffect(() => {
    if (!focus) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(ql)}&limit=6`, { signal: controller.signal });
        if (res.ok) setResults(await res.json());
      } catch {
        // búsqueda cancelada por una tecla nueva
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [ql, focus]);

  const close = useCallback(() => {
    setFocus(false);
    setHover(false);
    inputRef.current?.blur();
  }, []);

  const go = (slug: string) => {
    close();
    router.push(`/posts/${slug}`);
  };

  return (
    <div
      ref={rootRef}
      className={`nav-search ${expanded ? 'is-open' : ''}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => {
        // El foco sigue "dentro" mientras pase a algo del mismo bloque.
        if (!rootRef.current?.contains(e.relatedTarget as Node | null)) setFocus(false);
      }}
    >
      <button
        type="button"
        className="nav-search__trigger"
        aria-label={t.search}
        aria-expanded={expanded}
        onClick={() => {
          setFocus(true);
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
      >
        <IconSearch size={15} />
      </button>

      <label className="nav-search__box">
        <IconSearch size={15} />
        <input
          ref={inputRef}
          type="text"
          value={q}
          placeholder={ts.placeholder}
          aria-label={t.search}
          autoComplete="off"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              close();
            } else if (e.key === 'Enter') {
              if (results[0] && ql) go(results[0].slug);
              else if (ql) {
                close();
                router.push(`/search?q=${encodeURIComponent(ql)}`);
              }
            }
          }}
        />
        <kbd>Esc</kbd>
      </label>

      <div className="sr-only" role="status" aria-live="polite">
        {focus && ql && !loading ? pluralize(tsPage.count, results.length, { q: ql }) : ''}
      </div>

      {focus && (
        // mouseDown no le quita el foco al campo: así el clic en un resultado llega a su destino.
        <div className="nav-search__results" onMouseDown={(e) => e.preventDefault()}>
          {results.length === 0 ? (
            !loading && <div className="search-overlay__empty">{fmt(ts.empty, { q })}</div>
          ) : (
            <Fragment>
              <div className="search-overlay__group-label">{ql ? ts.results : ts.suggested}</div>
              {results.map((p) => (
                <Link
                  className="search-overlay__result plain"
                  key={p.slug}
                  href={`/posts/${p.slug}`}
                  onClick={(e) => {
                    // Clic normal: navegación del cliente y cierre; con Ctrl/Cmd el enlace abre en otra pestaña.
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    go(p.slug);
                  }}
                >
                  <div className="search-overlay__result-cat">{p.categoryName}</div>
                  <div className="search-overlay__result-title">{highlight(p.title, ql)}</div>
                  <IconCornerArrow size={14} />
                </Link>
              ))}
            </Fragment>
          )}
        </div>
      )}
    </div>
  );
}
