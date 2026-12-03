import { useId, type ChangeEvent } from 'react';
import { cn } from '../../lib/cn';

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
  const hintId = `${id}-hint`;
  function change(event: ChangeEvent<HTMLInputElement>) {
    onFiles(Array.from(event.currentTarget.files ?? []));
  }
  return (
    <div className={cn('w-file-upload', className)}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="file"
        name={name}
        accept={accept}
        multiple={multiple}
        onChange={change}
        aria-describedby={hint ? hintId : undefined}
      />
      {hint && <p id={hintId}>{hint}</p>}
    </div>
  );
}
