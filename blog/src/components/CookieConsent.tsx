'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import Link, { useLocale, useT } from '@/i18n/client';
import { CONSENT_KEY, disableGa, loadGa, parseConsent, type Consent } from '@/lib/analytics';

export const OPEN_EVENT = 'open-cookie-consent';

/**
 * Aviso de cookies y carga de GA4 con consentimiento. Solo se monta si hay un
 * id de medición. "Solo esenciales" (o Esc) no carga nada; la decisión queda en
 * este navegador y se puede cambiar desde el enlace "Cookies" del footer.
 */
export function CookieConsent({ gaId }: { gaId: string }) {
  const t = useT().common.cookies;
  const locale = useLocale();
  const pathname = usePathname();
  const [consent, setConsent] = useState<Consent | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);

  const decide = useCallback(
    (value: Consent) => {
      try {
        window.localStorage.setItem(CONSENT_KEY, value);
      } catch {
        // Sin almacenamiento: la decisión vale solo para esta visita.
      }
      if (value === 'accepted') loadGa(gaId);
      else disableGa(gaId);
      setConsent(value);
      setOpen(false);
    },
    [gaId],
  );

  // Lee la decisión guardada; sin ella, muestra el aviso tras el primer scroll (o a los 8 s).
  useEffect(() => {
    let saved: Consent | null = null;
    try {
      saved = parseConsent(window.localStorage.getItem(CONSENT_KEY));
    } catch {
      saved = null;
    }
    setConsent(saved);
    setReady(true);
    if (saved === 'accepted') loadGa(gaId);
    if (saved) return;

    const reveal = () => setOpen(true);
    const onScroll = () => window.scrollY > 80 && reveal();
    window.addEventListener('scroll', onScroll, { passive: true });
    const fallback = window.setTimeout(reveal, 8000);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(fallback);
    };
  }, [gaId]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && decide('rejected');
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, decide]);

  // Un page_view por ruta (la navegación entre páginas no recarga el documento).
  useEffect(() => {
    if (!ready || consent !== 'accepted' || typeof window.gtag !== 'function') return;
    window.gtag('event', 'page_view', {
      page_path: pathname,
      page_location: window.location.href,
      page_title: document.title,
      content_language: locale,
    });
  }, [ready, consent, pathname, locale]);

  if (!open) return null;
  return (
    <div className="cookie-banner" role="region" aria-label={t.regionAria}>
      <p className="cookie-banner__text">
        {t.text}{' '}
        <Link href="/privacy#cookies" className="cookie-banner__more">
          {t.more}
        </Link>
      </p>
      <div className="cookie-banner__actions">
        <button type="button" className="btn-secondary btn-sm" onClick={() => decide('rejected')}>
          {t.reject}
        </button>
        <button type="button" className="btn-primary btn-sm" onClick={() => decide('accepted')}>
          {t.accept}
        </button>
      </div>
    </div>
  );
}
