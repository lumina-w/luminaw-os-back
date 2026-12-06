import { useRef, type ChangeEvent } from 'react';
import { cn } from '@/lib/cn';
import { Avatar, type AvatarProps } from '@/components/atoms/avatar/avatar';
import { Icon } from '@/components/atoms/icon/icon';

export type AvatarUploadProps = AvatarProps & {
  /** Accessible name of the upload button ("Change profile photo"). */
  uploadLabel: string;
  onFiles: (files: File[]) => void;
  accept?: string;
  /** Form name of the file input; `name` is the person's name, as on `Avatar`. */
  inputName?: string;
  /** While the caller uploads: the button is busy and ignores clicks. */
  busy?: boolean;
};

/**
 * An avatar with a round upload button on its lower edge, for a person changing their own photo.
 * File selection only; uploading and validation belong to the consuming product.
 */
export function AvatarUpload({
  uploadLabel,
  onFiles,
  accept = 'image/*',
  inputName,
  busy = false,
  className,
  ...avatar
}: AvatarUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  function change(event: ChangeEvent<HTMLInputElement>) {
    onFiles(Array.from(event.currentTarget.files ?? []));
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
