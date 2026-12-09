import type { ReactNode } from 'react';
import { Eyebrow } from '@/components/atoms/eyebrow/eyebrow';
import { Heading, Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface ContactBandProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  /** One or two buttons ("Book a call", "Write on WhatsApp"). */
  actions: ReactNode;
  /** Email, phone or social links under the actions. */
  details?: ReactNode;
  /** `inverse` sets the band on the inverse background. */
  tone?: 'subtle' | 'inverse';
  className?: string;
}

/** Closing call to action of a page: title, a line of copy and the contact buttons. */
export function ContactBand({
  title,
  eyebrow,
  description,
  actions,
  details,
  tone = 'subtle',
  className,
}: ContactBandProps) {
  return (
    <section
      className={cn('w-contact-band', `w-contact-band--${tone}`, className)}
      data-surface={tone === 'inverse' ? 'dark' : undefined}
    >
      <div className="w-contact-band__copy">
        {eyebrow != null ? <Eyebrow>{eyebrow}</Eyebrow> : undefined}
        <Heading level={2} variant="display-sm">
          {title}
        </Heading>
        {description != null ? (
          <Text as="div" variant="body-lg" tone="secondary">
            {description}
          </Text>
        ) : undefined}
      </div>
      <div className="w-contact-band__actions">{actions}</div>
      {details != null ? <div className="w-contact-band__details">{details}</div> : undefined}
    </section>
  );
}
