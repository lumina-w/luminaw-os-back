import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/atoms/button/button';
import { Heading } from '@/components/atoms/text/text';

export interface DialogProps {
  open: boolean;
  title: ReactNode;
  children: ReactNode;
  onClose: () => void;
  className?: string;
}

/** Modal dialog using the browser's focus trapping and focus restoration. */
export function Dialog({ open, title, children, onClose, className }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={cn('w-dialog', className)}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <Heading level={2} id={titleId}>
        {title}
      </Heading>
      {children}
    </dialog>
  );
}

export interface ConfirmDialogProps extends Omit<DialogProps, 'children'> {
  children: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
}
/** Confirmation leaves the action and close state under the caller's control. */
export function ConfirmDialog({
  open,
  title,
  children,
  onClose,
  confirmLabel,
  cancelLabel,
  onConfirm,
  className,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} title={title} onClose={onClose} className={className}>
      <div>{children}</div>
      <div className="w-dialog__actions">
        <Button icon="x" variant="ghost" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button icon="check" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
