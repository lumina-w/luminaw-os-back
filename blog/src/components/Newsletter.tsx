'use client';

import { useState } from 'react';

import { IconArrowRight } from '@/components/icons';
import { useLocale, useT } from '@/i18n/client';
import { trackEvent } from '@/lib/analytics';

type Status = 'idle' | 'sending' | 'sent' | 'error';

export function Newsletter() {
  const tn = useT().nav.newsletter;
  const locale = useLocale();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('sending');
    setMessage('');
    const res = await fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    }).catch(() => null);
    if (res?.ok) {
      trackEvent('newsletter_signup', { content_language: locale });
      setStatus('sent');
      return;
    }
    const data = (await res?.json().catch(() => null)) as { error?: string } | null;
    setStatus('error');
    setMessage(data?.error ?? tn.error);
  }

  return (
    <section className="newsletter surface-dark">
      <div className="container">
        <div className="newsletter__grid">
          <div>
            <div className="eyebrow" style={{ color: 'var(--brand-light)', marginBottom: '16px' }}>
              {tn.eyebrow}
            </div>
            <h2>{tn.title}</h2>
            <p>{tn.body}</p>
          </div>
          <div>
            <form className="newsletter__form" onSubmit={onSubmit}>
              <label htmlFor="newsletter-email" className="sr-only">
                {tn.emailLabel}
              </label>
              <input
                id="newsletter-email"
                type="email"
                placeholder={tn.placeholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
              <button type="submit" disabled={status === 'sending' || status === 'sent'}>
                {status === 'sent' ? (
                  tn.subscribed
                ) : (
                  <>
                    {tn.subscribe} <IconArrowRight size={14} stroke={2} />
                  </>
                )}
              </button>
            </form>
            <span className="sr-only" role="status" aria-live="polite">
              {status === 'sent' ? tn.subscribed : ''}
            </span>
            {status === 'error' && (
              <p className="newsletter__status" role="alert">
                {message}
              </p>
            )}
            <p className="newsletter__terms">{tn.terms}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
