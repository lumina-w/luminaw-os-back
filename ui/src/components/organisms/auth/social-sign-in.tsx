'use client';

import { IconButton } from '@/components/atoms/button/button';
import { Divider } from '@/components/atoms/divider/divider';
import type { IconName } from '@/icons/icon-data';

export type SocialProvider = 'google' | 'github' | 'linkedin';

export interface SocialSignInLabels {
  /** Accessible name of each provider button ("Continue with Google"). */
  providers: Partial<Record<SocialProvider, string>>;
  /** Text of the divider between the providers and the form ("or with your email"). */
  divider: string;
}

export interface SocialSignInProps {
  /** Providers in the order shown, one equal column each. */
  providers: readonly SocialProvider[];
  labels: SocialSignInLabels;
  onProvider: (provider: SocialProvider) => void;
  /** While set, the buttons are disabled and this says why ("Signing in"). */
  busy?: string;
}

const providerIcon: Record<SocialProvider, IconName> = {
  google: 'logo-google',
  github: 'logo-github',
  linkedin: 'logo-linkedin',
};

/** Icon buttons for the identity providers, one equal column each, then an "or" divider. */
export function SocialSignIn({ providers, labels, onProvider, busy }: SocialSignInProps) {
  if (providers.length === 0) return null;
  return (
    <div className="w-auth-social">
      <div className="w-auth-social__providers">
        {providers.map((provider) => (
          <IconButton
            key={provider}
            type="button"
            icon={providerIcon[provider]}
            label={labels.providers[provider] ?? provider}
            disabled={busy !== undefined}
            disabledReason={busy ?? ''}
            onClick={() => onProvider(provider)}
          />
        ))}
      </div>
      <Divider>{labels.divider}</Divider>
    </div>
  );
}
