'use client';

import { useCallback, useEffect, useState } from 'react';

export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 2600);
    return () => clearTimeout(t);
  }, [message]);
  const show = useCallback((m: string) => setMessage(m), []);
  // La región viva existe siempre (vacía) para que los lectores de pantalla
  // anuncien el cambio; el aviso visual no se repite para ellos.
  const toast = (
    <>
      <span className="sr-only" role="status" aria-live="polite">
        {message ?? ''}
      </span>
      {message && (
        <div className="toast" aria-hidden="true">
          {message}
        </div>
      )}
    </>
  );
  return { show, toast };
}
