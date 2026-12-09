'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Input } from '@/components/atoms/form/form';
import { Heading, Text } from '@/components/atoms/text/text';
import { Field } from '@/components/molecules/field/field';
import { Notice } from '@/components/molecules/notice/notice';
import { cn } from '@/lib/cn';

export interface NewsletterLabels {
  title: ReactNode;
  description?: ReactNode;
  email: string;
  placeholder: string;
  submit: string;
  pending: string;
  /** Shown once subscribed ("Check your inbox to confirm"). */
  success: ReactNode;
  /** Shown when the address does not look like an email. */
  invalidEmail: string;
}

export interface NewsletterProps {
  labels: NewsletterLabels;
  onSubmit: (email: string) => void;
  status?: 'idle' | 'pending' | 'success' | 'error';
  /** Error from the server ("We could not subscribe you"). */
  error?: ReactNode;
  /** Privacy or consent note under the field. */
  note?: ReactNode;
  /** `band` spans the page with a subtle background; `card` sits in a column. */
  variant?: 'band' | 'card';
  className?: string;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Email sign-up: a title, a short pitch, one field and the subscribe button. */
export function Newsletter({
  labels,
  onSubmit,
  status = 'idle',
  error,
  note,
  variant = 'band',
  className,
}: NewsletterProps) {
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = email.trim();
    if (!emailPattern.test(value)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onSubmit(value);
  }

  return (
    <section className={cn('w-newsletter', `w-newsletter--${variant}`, className)}>
      <div className="w-newsletter__copy">
        <Heading level={2} variant="heading-lg">
          {labels.title}
        </Heading>
        {labels.description != null ? (
          <Text as="div" tone="secondary">
            {labels.description}
          </Text>
        ) : undefined}
      </div>
      {status === 'success' ? (
        <Notice tone="success">{labels.success}</Notice>
      ) : (
        <form className="w-newsletter__form" noValidate onSubmit={submit}>
          <Field
            label={labels.email}
            placeholder={labels.placeholder}
            error={invalid ? labels.invalidEmail : undefined}
            helper={note}
            required
          >
            {(control) => (
              <Input
                {...control}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            )}
          </Field>
          <Button
            type="submit"
            icon="envelope"
            loading={status === 'pending'}
            loadingLabel={labels.pending}
          >
            {labels.submit}
          </Button>
          {status === 'error' && error != null ? <Notice tone="danger">{error}</Notice> : undefined}
        </form>
      )}
    </section>
  );
}
