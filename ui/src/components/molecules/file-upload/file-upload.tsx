'use client';

import { useId, useRef, type ChangeEvent } from 'react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';

export interface FileUploadProps {
  label: string;
  name?: string;
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  hint?: string;
  className?: string;
}
/** File selection only; uploading and validation belong to the consuming product. */
export function FileUpload({
  label,
  name,
  accept,
  multiple,
  onFiles,
  hint,
  className,
}: FileUploadProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const hintId = `${id}-hint`;
  function change(event: ChangeEvent<HTMLInputElement>) {
    onFiles(Array.from(event.currentTarget.files ?? []));
  }
  return (
    <div className={cn('w-file-upload', className)}>
      <Button
        variant="tertiary"
        onClick={() => input.current?.click()}
        aria-describedby={hint ? hintId : undefined}
      >
        {label}
      </Button>
      <input
        id={id}
        ref={input}
        className="w-sr-only"
        tabIndex={-1}
        aria-label={label}
        type="file"
        name={name}
        accept={accept}
        multiple={multiple}
        onChange={change}
        aria-describedby={hint ? hintId : undefined}
      />
      {hint && (
        <Text id={hintId} tone="secondary">
          {hint}
        </Text>
      )}
    </div>
  );
}
