'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { useT } from '@/i18n/client';
import { SITE } from '@/lib/site';

const CLOSE_MS = 180;

type Pending = { message: string; confirmLabel?: string; resolve: (ok: boolean) => void };

/**
 * Reemplazo de `window.confirm` con la misma API de promesa: `const ok = await ask(...)`.
 * Aparece y se cierra con una transición suave, se cierra con Escape o al pulsar fuera.
 */
export function useConfirm(): { ask: (message: string, confirmLabel?: string) => Promise<boolean>; dialog: ReactNode } {
  const t = useT().common.dialog;
  const [pending, setPending] = useState<Pending | null>(null);
  const [closing, setClosing] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const isOpen = pending !== null;

  const ask = useCallback(
    (message: string, confirmLabel?: string) =>
      new Promise<boolean>((resolve) => {
        setClosing(false);
        setPending({ message, confirmLabel, resolve });
      }),
    [],
  );

  const close = useCallback(
    (ok: boolean) => {
      if (!pending || closing) return;
      setClosing(true);
      pending.resolve(ok);
      window.setTimeout(() => {
        setPending(null);
        setClosing(false);
      }, CLOSE_MS);
    },
    [pending, closing],
  );

  // Al abrir, el foco pasa al diálogo; al cerrar, vuelve a lo que lo abrió.
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();
    return () => opener?.focus();
  }, [isOpen]);

  // Escape cierra y Tab no sale del diálogo (el foco da la vuelta entre sus botones).
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? []);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panelRef.current?.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panelRef.current?.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, close]);

  const dialog =
    pending && typeof document !== 'undefined'
      ? createPortal(
          <div className={`modal${closing ? ' modal--closing' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && close(false)}>
            <div ref={panelRef} className="modal__panel" role="alertdialog" aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-message">
              <div className="modal__brand">
                <Image src="/brand/logo-mark.png" alt="" width={35} height={22} />
                <span>{SITE.brand} · Blog</span>
              </div>
              <h2 id="modal-title" className="modal__title">
                {t.title}
              </h2>
              <p id="modal-message" className="modal__text">
                {pending.message}
              </p>
              <div className="modal__actions">
                <button ref={cancelRef} type="button" className="btn-secondary btn-sm modal__cancel" onClick={() => close(false)}>
                  {t.cancel}
                </button>
                <button type="button" className="btn-primary btn-sm" onClick={() => close(true)}>
                  {pending.confirmLabel ?? t.confirm}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return { ask, dialog };
}
