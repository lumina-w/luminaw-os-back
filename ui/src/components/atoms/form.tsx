import type {
  InputHTMLAttributes,
  LabelHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from 'react';
import { cn } from '../../lib/cn';
import { Icon } from './icon';

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  children: ReactNode;
  /** Shows the required asterisk; the control itself still needs `required`. */
  required?: boolean;
  /** Text after the label for optional fields ("Optional"). */
  optionalText?: string;
}

export function Label({ children, required, optionalText, className, ...props }: LabelProps) {
  return (
    <label className={cn('w-label', className)} {...props}>
      {children}
      {required && (
        <span aria-hidden="true" className="w-label__required">
          *
        </span>
      )}
      {optionalText && !required && (
        <>
          {' '}
          <span className="w-label__optional">{optionalText}</span>
        </>
      )}
    </label>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Error state; also set `aria-describedby` to the ErrorText id. */
  invalid?: boolean;
}

export function Input({ invalid, className, type = 'text', ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn('w-input', className)}
      type={type}
      {...props}
    />
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export function Textarea({ invalid, className, ...props }: TextareaProps) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={cn('w-input', 'w-textarea', className)}
      {...props}
    />
  );
}

export interface CheckProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Visible text; the whole row is the hit area. */
  children: ReactNode;
  invalid?: boolean;
}

export function Checkbox({ children, invalid, className, ...props }: CheckProps) {
  return (
    <label className={cn('w-check', className)}>
      <input
        aria-invalid={invalid || undefined}
        className="w-check__control"
        type="checkbox"
        {...props}
      />
      <span>{children}</span>
    </label>
  );
}

export type RadioProps = Omit<CheckProps, 'invalid'>;

/** Radios report errors on their group (fieldset), not one by one. */
export function Radio({ children, className, ...props }: RadioProps) {
  return (
    <label className={cn('w-check', className)}>
      <input className="w-check__control" type="radio" {...props} />
      <span>{children}</span>
    </label>
  );
}

export interface FieldTextProps {
  /** Referenced by the control's `aria-describedby`. */
  id: string;
  children: ReactNode;
  className?: string;
}

export function HelperText({ id, children, className }: FieldTextProps) {
  return (
    <p className={cn('w-helper-text', className)} id={id}>
      {children}
    </p>
  );
}

/** Field error, announced when it appears. */
export function ErrorText({ id, children, className }: FieldTextProps) {
  return (
    <p className={cn('w-error-text', className)} id={id} role="alert">
      <Icon name="x" size="sm" />
      {children}
    </p>
  );
}
