'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const ITEMS = '[role="menuitem"]';

/**
 * Comportamiento de teclado de un menú desplegable (patrón "menu button"):
 * al abrir enfoca el primer elemento, las flechas/Inicio/Fin se mueven entre
 * opciones, Escape cierra y devuelve el foco al botón, y Tab o un clic fuera lo
 * cierran. Quien lo usa pone `role="menu"` en la lista y `role="menuitem"` en cada opción.
 */
export function useMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    rootRef.current?.querySelector<HTMLElement>(ITEMS)?.focus();
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [open]);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (!open) {
        if (event.key === 'ArrowDown' && event.target === triggerRef.current) {
          event.preventDefault();
          setOpen(true);
        }
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close(true);
        return;
      }
      if (event.key === 'Tab') {
        setOpen(false);
        return;
      }
      const items = Array.from(rootRef.current?.querySelectorAll<HTMLElement>(ITEMS) ?? []);
      if (items.length === 0) return;
      const index = items.indexOf(document.activeElement as HTMLElement);
      let next: number | null = null;
      if (event.key === 'ArrowDown') next = (index + 1) % items.length;
      else if (event.key === 'ArrowUp') next = (index - 1 + items.length) % items.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = items.length - 1;
      if (next !== null) {
        event.preventDefault();
        items[next].focus();
      }
    },
    [open, close],
  );

  return { open, setOpen, close, rootRef, triggerRef, onKeyDown };
}
