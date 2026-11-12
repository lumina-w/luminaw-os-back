'use client';

import { useAlternates } from '@/i18n/alternates';
import { useInternalPathname, useLocale } from '@/i18n/client';
import { LOCALE_COOKIE, LOCALE_LABEL, otherLocale } from '@/i18n/config';
import { toPublicPath } from '@/i18n/paths';
import { trackEvent } from '@/lib/analytics';

/**
 * Cambia el idioma de la página actual al otro. Es un enlace normal (recarga
 * completa) que además guarda el idioma en la cookie. Una página cuya versión
 * en el otro idioma tiene otra ruta (un post) la declara con `AlternateLinks`.
 */
export function LanguageSwitch({ className = '' }: { className?: string }) {
  const locale = useLocale();
  const other = otherLocale(locale);
  const internal = useInternalPathname();
  const alternate = useAlternates()?.[other];
  const href = alternate ?? toPublicPath(internal, other);

  return (
    <a
      className={`lang-switch ${className}`.trim()}
      href={href}
      hrefLang={other}
      lang={other}
      aria-label={LOCALE_LABEL[other]}
      title={LOCALE_LABEL[other]}
      onClick={(event) => {
        document.cookie = `${LOCALE_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`;
        trackEvent('language_switch', { from: locale, to: other });
        // Conserva la búsqueda (?q=, ?page=) cuando la ruta se traduce sola.
        if (!alternate) event.currentTarget.search = window.location.search;
      }}
    >
      {other.toUpperCase()}
    </a>
  );
}
