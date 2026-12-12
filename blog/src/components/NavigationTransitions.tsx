'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const NAVIGATING_CLASS = 'is-navigating';
// Si la navegación es instantánea no se muestra el loader (evita el parpadeo).
const SHOW_DELAY_MS = 150;
// Mismo tiempo que el loader de la landing antes de ocultarse al terminar.
const HIDE_DELAY_MS = 320;
// Red de seguridad: si la ruta no cambia (mismo path, error), se oculta solo.
const MAX_VISIBLE_MS = 6000;

export function NavigationTransitions() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [filled, setFilled] = useState(false);
  const pending = useRef(false);
  const hideRef = useRef<() => void>(() => {});
  const timers = useRef<{ show?: number; hide?: number; max?: number }>({});

  // El loader aparece al pulsar un enlace interno y se oculta cuando cambia la ruta.
  useEffect(() => {
    let clearTransition: number | undefined;
    const t = timers.current;

    const hide = () => {
      pending.current = false;
      window.clearTimeout(t.show);
      window.clearTimeout(t.max);
      window.clearTimeout(t.hide);
      t.hide = window.setTimeout(() => {
        setVisible(false);
        setFilled(false);
      }, HIDE_DELAY_MS);
    };
    hideRef.current = hide;

    const handleLinkClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
      if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;

      const href = link.getAttribute('href');
      if (!href || href.startsWith('#')) return;

      const destination = new URL(href, window.location.href);
      if (destination.origin !== window.location.origin) return;

      document.documentElement.classList.add(NAVIGATING_CLASS);
      window.clearTimeout(clearTransition);
      clearTransition = window.setTimeout(() => {
        document.documentElement.classList.remove(NAVIGATING_CLASS);
      }, 500);

      if (destination.pathname === window.location.pathname && destination.search === window.location.search) return;

      pending.current = true;
      window.clearTimeout(t.hide);
      window.clearTimeout(t.show);
      window.clearTimeout(t.max);
      t.show = window.setTimeout(() => {
        setVisible(true);
        requestAnimationFrame(() => setFilled(true));
      }, SHOW_DELAY_MS);
      t.max = window.setTimeout(hide, MAX_VISIBLE_MS);
    };

    document.addEventListener('click', handleLinkClick, true);
    return () => {
      document.removeEventListener('click', handleLinkClick, true);
      window.clearTimeout(clearTransition);
      window.clearTimeout(t.show);
      window.clearTimeout(t.hide);
      window.clearTimeout(t.max);
      document.documentElement.classList.remove(NAVIGATING_CLASS);
    };
  }, []);

  useEffect(() => {
    if (pending.current) hideRef.current();
  }, [pathname]);

  return (
    <div className={`loader${visible ? '' : ' loader--hidden'}`} aria-hidden="true">
      <div className="loader__inner">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="loader__logo" src="/brand/logo.webp" alt="" width="48" height="48" />
        <div className="loader__bar">
          <div className="loader__bar-fill" style={filled ? { width: '100%' } : undefined} />
        </div>
      </div>
    </div>
  );
}
