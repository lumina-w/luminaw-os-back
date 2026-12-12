'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { IconName } from '@/icons/icon-data';
import { Button, type ButtonTone } from '@/components/atoms/button/button';
import { Heading } from '@/components/atoms/text/text';

export interface DialogProps {
  open: boolean;
  title: ReactNode;
  children: ReactNode;
  onClose: () => void;
  className?: string;
  /** `narrow` for single-column forms (sign-in, codes, a password): `--w-layout-panel-narrow` wide. */
  size?: 'default' | 'narrow';
}

/** True when the pointer is on the backdrop: the dialog itself is the target, outside its box. */
function onBackdrop(dialog: HTMLDialogElement, event: MouseEvent) {
  if (event.target !== dialog) return false;
  const box = dialog.getBoundingClientRect();
  return (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  );
}

/**
 * Modal dialog using the browser's focus trapping and focus restoration. Escape and a click on the
 * backdrop call `onClose`; a press that starts inside (selecting text) and ends outside does not.
 */
export function Dialog({
  open,
  title,
  children,
  onClose,
  className,
  size = 'default',
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  const titleId = useId();
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  // Pointer-only shortcut, so it is wired natively: Escape (onCancel) is the keyboard equivalent.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    let pressedOnBackdrop = false;
    const press = (event: MouseEvent) => {
      pressedOnBackdrop = onBackdrop(dialog, event);
    };
    const release = (event: MouseEvent) => {
      const closes = pressedOnBackdrop && onBackdrop(dialog, event);
      pressedOnBackdrop = false;
      if (closes) closeRef.current();
    };
    dialog.addEventListener('mousedown', press);
    dialog.addEventListener('click', release);
    return () => {
      dialog.removeEventListener('mousedown', press);
      dialog.removeEventListener('click', release);
    };
  }, []);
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
      className={cn('w-dialog', size === 'narrow' && 'w-dialog--narrow', className)}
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
  /**
   * `danger` for a destructive confirmation (delete, revoke): the confirm button turns red and
   * its icon defaults to `trash`. Say what will be lost in `children`.
   */
  tone?: ButtonTone;
  /** Icon of the confirm button. Defaults to `check`, or `trash` with `tone="danger"`. */
  confirmIcon?: IconName;
  /** While the confirmed action runs: the confirm button shows a spinner and blocks repeats. */
  loading?: boolean;
  /** Confirm label while loading, naming the state in progress ("Deleting"). */
  loadingLabel?: ReactNode;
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
  tone = 'default',
  confirmIcon,
  loading = false,
  loadingLabel,
  className,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} title={title} onClose={onClose} className={className}>
      <div>{children}</div>
      <div className="w-dialog__actions">
        <Button icon="x" variant="ghost" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          icon={confirmIcon ?? (tone === 'danger' ? 'trash' : 'check')}
          tone={tone}
          loading={loading}
          loadingLabel={loadingLabel}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
