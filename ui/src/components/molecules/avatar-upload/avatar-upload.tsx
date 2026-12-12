'use client';

import { useRef, type ChangeEvent } from 'react';
import { cn } from '@/lib/cn';
import { Avatar, type AvatarProps } from '@/components/atoms/avatar/avatar';
import { Icon } from '@/components/atoms/icon/icon';

export type AvatarUploadProps = AvatarProps & {
  /** Accessible name of the upload button ("Change profile photo"). */
  uploadLabel: string;
  /** Files that match `accept`. Not called when every chosen file was rejected. */
  onFiles: (files: File[]) => void;
  /**
   * Comma-separated MIME types (`image/png`, `image/*`) and extensions (`.webp`), as on a file
   * input. The picker filters by it, and a file that still does not match goes to `onReject`.
   */
  accept?: string;
  /** Files that do not match `accept`, for the product to explain (a danger toast). */
  onReject?: (files: File[]) => void;
  /** Form name of the file input; `name` is the person's name, as on `Avatar`. */
  inputName?: string;
  /** While the caller uploads: the button is busy and ignores clicks. */
  busy?: boolean;
};

/** True when the file's MIME type or extension is one of the accepted tokens. */
export function matchesAccept(file: File, accept: string) {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
    .some((token) => {
      if (token.startsWith('.')) return name.endsWith(token);
      if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
      return type === token;
    });
}

/**
 * An avatar with a round upload button on its lower edge, for a person changing their own photo.
 * File selection and the `accept` check only; uploading and content validation belong to the
 * consuming product (a file can lie about its type).
 */
export function AvatarUpload({
  uploadLabel,
  onFiles,
  onReject,
  accept = 'image/*',
  inputName,
  busy = false,
  className,
  ...avatar
}: AvatarUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  function change(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    const accepted = files.filter((file) => matchesAccept(file, accept));
    const rejected = files.filter((file) => !accepted.includes(file));
    if (rejected.length) onReject?.(rejected);
    if (accepted.length) onFiles(accepted);
    // The same file can be chosen again after a failed upload.
    event.currentTarget.value = '';
  }
  return (
    <span className={cn('w-avatar-upload', className)}>
      <Avatar {...avatar} />
      <button
        type="button"
        className="w-avatar-upload__button"
        aria-label={uploadLabel}
        aria-busy={busy || undefined}
        onClick={() => {
          if (!busy) input.current?.click();
        }}
      >
        <Icon name="upload-simple" size="sm" />
      </button>
      <input
        ref={input}
        className="w-sr-only"
        tabIndex={-1}
        aria-hidden="true"
        type="file"
        name={inputName}
        accept={accept}
        onChange={change}
      />
    </span>
  );
}
