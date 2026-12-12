import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/atoms/button/button';

interface CookieConsentBaseProps {
  label: string;
  children: ReactNode;
  acceptLabel: string;
  rejectLabel: string;
  onAccept: () => void;
  onReject: () => void;
  className?: string;
}
export type CookieConsentProps = CookieConsentBaseProps &
  (
    | { preferencesLabel: string; onPreferences: () => void }
    | { preferencesLabel?: never; onPreferences?: never }
  );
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
      {/* The preferences link continues the message; the buttons are the decision. */}
      <div className="w-cookie-consent__text">
        <span>{children}</span>
        {preferencesLabel && onPreferences && (
          <CookiePreferences label={preferencesLabel} onOpen={onPreferences} />
        )}
      </div>
      <div className="w-cookie-consent__actions">
        <Button icon="x" variant="secondary" size="md" onClick={onReject}>
          {rejectLabel}
        </Button>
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
