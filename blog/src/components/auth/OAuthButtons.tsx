'use client';

import { signIn } from 'next-auth/react';

import { IconGithub, IconGoogle, IconLinkedin } from '@/components/icons';
import Link, { useLocalizePath, useT } from '@/i18n/client';

export type OAuthProvider = { id: string; name: string };

const ICONS: Record<string, typeof IconGoogle> = {
  google: IconGoogle,
  github: IconGithub,
  linkedin: IconLinkedin,
};

export function OAuthButtons({ providers, callbackUrl }: { providers: OAuthProvider[]; callbackUrl: string }) {
  const a = useT().auth;
  const localize = useLocalizePath();
  if (providers.length === 0) return null;
  return (
    <>
      <div className="divider">{a.oauthDivider}</div>
      <div className="oauth-list">
        {providers.map((p) => {
          const Icon = ICONS[p.id];
          return (
            <button
              key={p.id}
              type="button"
              className="btn-secondary oauth-btn"
              onClick={() => signIn(p.id, { callbackUrl: localize(callbackUrl) })}
            >
              {Icon && <Icon size={16} />} {p.name}
            </button>
          );
        })}
      </div>
      <span className="field__hint">
        {a.accept.continuing} <Link href="/terms">{a.accept.terms}</Link> {a.accept.and}{' '}
        <Link href="/privacy">{a.accept.privacy}</Link>.
      </span>
    </>
  );
}
