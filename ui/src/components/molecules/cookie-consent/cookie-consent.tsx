import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/atoms/button/button';

export interface CookieConsentProps {
  label: string;
  children: ReactNode;
  acceptLabel: string;
  rejectLabel: string;
  onAccept: () => void;
  onReject: () => void;
  preferencesLabel?: string;
  onPreferences?: () => void;
  className?: string;
}
/** Consent presentation only; the product controls storage and tracking. */
export function CookieConsent({
  label,
  children,
  acceptLabel,
  rejectLabel,
  onAccept,
  onReject,
  preferencesLabel,
  onPreferences,
  className,
}: CookieConsentProps) {
  return (
    <section aria-label={label} className={cn('w-cookie-consent', className)}>
      <div>{children}</div>
      <div className="w-cookie-consent__actions">
        <Button icon="x" variant="secondary" size="md" onClick={onReject}>
          {rejectLabel}
        </Button>
        {preferencesLabel && onPreferences && (
          <Button icon="list" variant="ghost" size="md" onClick={onPreferences}>
            {preferencesLabel}
          </Button>
        )}
        <Button icon="check" size="md" onClick={onAccept}>
          {acceptLabel}
        </Button>
      </div>
    </section>
  );
}

export interface CookiePreferencesProps {
  label: string;
  onOpen: () => void;
}

/** Reopens the product's consent settings from a footer or account page. */
export function CookiePreferences({ label, onOpen }: CookiePreferencesProps) {
  return (
    <Button variant="tertiary" onClick={onOpen}>
      {label}
    </Button>
  );
}
