import type { FormHTMLAttributes, ReactNode } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Heading, Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
export interface FormProps extends Omit<FormHTMLAttributes<HTMLFormElement>, 'title'> {
  title?: string;
  description?: ReactNode;
  children: ReactNode;
  submitLabel: string;
  cancel?: ReactNode;
  pending?: boolean;
  pendingLabel?: string;
  className?: string;
}
export function Form({
  title,
  description,
  children,
  submitLabel,
  cancel,
  pending = false,
  pendingLabel = 'Enviando',
  className,
  ...props
}: FormProps) {
  return (
    <form className={cn('w-form-layout', className)} noValidate {...props}>
      {(title || description) && (
        <header className="w-form-layout__header">
          {title && (
            <Heading level={2} variant="heading-md">
              {title}
            </Heading>
          )}
          {description && (
            <Text as="div" tone="secondary">
              {description}
            </Text>
          )}
        </header>
      )}
      <div className="w-form-layout__fields">{children}</div>
      <div className="w-form-layout__actions">
        {cancel}
        <Button type="submit" icon="arrow-right" loading={pending} loadingLabel={pendingLabel}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
