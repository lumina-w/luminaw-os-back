'use client';

import type { AnchorHTMLAttributes } from 'react';

import { trackEvent } from '@/lib/analytics';

/** Enlace externo que además manda un evento a GA4 al hacer clic (si la persona aceptó las cookies). */
export function TrackedLink({
  event,
  params,
  onClick,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { event: string; params?: Record<string, string | number> }) {
  return (
    <a
      {...props}
      onClick={(e) => {
        trackEvent(event, params);
        onClick?.(e);
      }}
    />
  );
}
