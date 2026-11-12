'use client';

import { OPEN_EVENT } from '@/components/CookieConsent';

/** Enlace del footer para reabrir el aviso y cambiar la decisión sobre las cookies. */
export function CookiePreferences({ label }: { label: string }) {
  return (
    <button type="button" className="footer__link-button" onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
      {label}
    </button>
  );
}
