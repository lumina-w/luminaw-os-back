import type { ReactNode } from 'react';
import { Dialog } from '@/components/molecules/dialog/dialog';
import { Row } from '@/components/molecules/row/row';
import { cn } from '@/lib/cn';

export interface DetailField {
  label: ReactNode;
  value: ReactNode;
}

export interface DetailDialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** A status badge or short line under the title. */
  status?: ReactNode;
  /** Label and value pairs, in the order given. */
  fields?: readonly DetailField[];
  /** Anything else: a Timeline, a RecordList, notes. */
  children?: ReactNode;
  /** An ActionBar or buttons at the bottom. */
  actions?: ReactNode;
  className?: string;
}

/** One record in a dialog: status, its fields, related content and the moves it allows. */
export function DetailDialog({
  open,
  onClose,
  title,
  status,
  fields,
  children,
  actions,
  className,
}: DetailDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      className={cn('w-detail-dialog', className)}
    >
      {status && <div className="w-detail-dialog__status">{status}</div>}
      {fields && fields.length > 0 && (
        <div className="w-detail-dialog__fields">
          {fields.map((field, index) => (
            <Row key={index} label={field.label}>
              {field.value}
            </Row>
          ))}
        </div>
      )}
      {children}
      {actions && <div className="w-detail-dialog__actions">{actions}</div>}
    </Dialog>
  );
}
