'use client';

import { useState } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Code } from '@/components/atoms/code/code';
import { Text } from '@/components/atoms/text/text';
import {
  CodeVerification,
  type CodeVerificationLabels,
} from '@/components/organisms/code-verification/code-verification';

export interface TwoFactorSetupLabels extends CodeVerificationLabels {
  /** First instruction: which apps work and what to do with the QR code. */
  scan: string;
  /** Alternative text of the QR code image. */
  qrAlt: string;
  /** Introduces the key for apps that cannot scan ("Or type this key"). */
  manualEntry: string;
  copySecret: string;
  /** State after copying ("Key copied"). */
  copied: string;
}

export interface TwoFactorSetupProps {
  labels: TwoFactorSetupLabels;
  /** QR code image of the `otpauth://` link: a data URI or a URL the auth server gave. */
  qrCode: string;
  /** The same key as text, for apps that cannot scan. */
  secret: string;
  onSubmit: (code: string) => void;
  pending?: boolean;
}

/**
 * Links an authenticator app: the instruction, the QR code and its key as text with a copy
 * button, all centred, then the first code the app shows, which confirms the link.
 */
export function TwoFactorSetup({ labels, qrCode, secret, onSubmit, pending }: TwoFactorSetupProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="w-auth-form">
      <div className="w-auth-scan">
        <Text>{labels.scan}</Text>
        <img
          className="w-auth-qr"
          data-surface="light"
          src={qrCode}
          alt={labels.qrAlt}
          width={192}
          height={192}
        />
        <div className="w-auth-secret">
          <Text tone="secondary">{labels.manualEntry}</Text>
          <Code className="w-auth-secret__key">{secret}</Code>
          <Button
            type="button"
            variant="ghost"
            size="compact"
            icon={copied ? 'check' : 'copy'}
            onClick={() => void copy()}
          >
            {copied ? labels.copied : labels.copySecret}
          </Button>
        </div>
      </div>
      <CodeVerification labels={labels} onSubmit={onSubmit} pending={pending} />
    </div>
  );
}
