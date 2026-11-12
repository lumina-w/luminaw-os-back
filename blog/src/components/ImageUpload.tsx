'use client';

import { useRef, useState } from 'react';

import { useT } from '@/i18n/client';
import type { ImageKind } from '@/lib/image-type';

type Props = {
  kind: ImageKind;
  label: string;
  /** Recibe la URL pública de la imagen ya subida. */
  onUploaded: (url: string) => void;
  onError?: (message: string) => void;
  className?: string;
};

/** Botón que sube una imagen a /api/upload y devuelve su URL. */
export function ImageUpload({ kind, label, onUploaded, onError, className = 'btn-secondary btn-sm' }: Props) {
  const t = useT().account.upload;
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    const body = new FormData();
    body.set('kind', kind);
    body.set('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body }).catch(() => null);
    setUploading(false);

    const data = (await res?.json().catch(() => null)) as { url?: string; error?: string } | null;
    if (!res?.ok || !data?.url) {
      onError?.(data?.error ?? t.failed);
      return;
    }
    onUploaded(data.url);
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={onChange}
        hidden
        data-testid={`upload-${kind}`}
      />
      <button type="button" className={className} disabled={uploading} onClick={() => input.current?.click()}>
        {uploading ? t.uploading : label}
      </button>
    </>
  );
}
