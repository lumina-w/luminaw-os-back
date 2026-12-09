'use client';

import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { ErrorText, HelperText, Label } from '@/components/atoms/form/form';

export interface FieldControlProps {
  id: string;
  'aria-describedby'?: string;
  invalid?: boolean;
  required?: boolean;
  placeholder?: string;
}

export interface FieldProps {
  label: ReactNode;
  /** Guidance under the control ("We reply within one day"). */
  helper?: ReactNode;
  /** Error under the control; also marks it invalid. */
  error?: ReactNode;
  required?: boolean;
  /** Example of what to type ("name@luminaw.co"), handed to the control; never a second label. */
  placeholder?: string;
  /** Marks an optional field ("Optional"). */
  optionalText?: string;
  /** Control id; generated when omitted. */
  id?: string;
  /** Receives the props that wire the control to its label, helper and error. */
  children: (control: FieldControlProps) => ReactNode;
  className?: string;
}

/**
 * Label, control, helper and error wired together: ids, `aria-describedby`, invalid and
 * required state. Works with Input, Textarea, Select, Slider and SearchField.
 */
export function Field({
  label,
  helper,
  error,
  required,
  placeholder,
  optionalText,
  id,
  children,
  className,
}: FieldProps) {
  const autoId = useId();
  const controlId = id ?? autoId;
  const helperId = `${controlId}-helper`;
  const errorId = `${controlId}-error`;
  const describedBy = [helper && helperId, error && errorId].filter(Boolean).join(' ');

  return (
    <div className={cn('w-field', className)}>
      <Label htmlFor={controlId} optionalText={optionalText} required={required}>
        {label}
      </Label>
      {children({
        id: controlId,
        'aria-describedby': describedBy || undefined,
        invalid: error ? true : undefined,
        required,
        placeholder,
      })}
      {helper && <HelperText id={helperId}>{helper}</HelperText>}
      {error && <ErrorText id={errorId}>{error}</ErrorText>}
    </div>
  );
}
