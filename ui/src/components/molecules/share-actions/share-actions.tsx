'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { IconButton } from '@/components/atoms/button/button';
import type { IconName } from '@/icons/icon-data';
import { cn } from '@/lib/cn';

export type ShareNetwork = 'x' | 'linkedin' | 'facebook' | 'whatsapp' | 'email';

export interface ShareTarget {
  network: ShareNetwork;
  /** Accessible name ("Share on LinkedIn"). */
  label: string;
}

export interface ShareActionsProps {
  url: string;
  title: string;
  /** Names the group ("Share this article"). */
  label: string;
  targets?: readonly ShareTarget[];
  /** Adds a copy-link button with this name ("Copy link"). */
  copyLabel?: string;
  /** Name once copied ("Link copied"). */
  copiedLabel?: string;
  /** Adds the system share sheet, where the browser has one ("Share"). */
  nativeLabel?: string;
  className?: string;
}

const icons: Record<ShareNetwork, IconName> = {
  x: 'logo-x',
  linkedin: 'logo-linkedin',
  facebook: 'logo-facebook',
  whatsapp: 'logo-whatsapp',
  email: 'envelope',
};

const subscribeNever = () => () => undefined;

/** The address that shares `url` on a network. */
export function shareHref(network: ShareNetwork, url: string, title: string): string {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  switch (network) {
    case 'x':
      return `https://x.com/intent/post?url=${u}&text=${t}`;
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${u}`;
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${u}`;
    case 'whatsapp':
      return `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`;
    case 'email':
      return `mailto:?subject=${t}&body=${u}`;
  }
}

/** Share links for an article, plus copy-link and the system share sheet. */
export function ShareActions({
  url,
  title,
  label,
  targets = [],
  copyLabel,
  copiedLabel,
  nativeLabel,
  className,
}: ShareActionsProps) {
  const [copied, setCopied] = useState(false);
  const canShare = useSyncExternalStore(
    subscribeNever,
    () => typeof navigator.share === 'function',
    () => false,
  );

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <div role="group" aria-label={label} className={cn('w-share-actions', className)}>
      {nativeLabel != null && canShare ? (
        <IconButton
          icon="share-network"
          label={nativeLabel}
          onClick={() => {
            navigator.share({ url, title }).catch(() => undefined);
          }}
        />
      ) : undefined}
      {targets.map((target) => (
        <IconButton
          key={target.network}
          icon={icons[target.network]}
          label={target.label}
          href={shareHref(target.network, url, title)}
          target={target.network === 'email' ? undefined : '_blank'}
        />
      ))}
      {copyLabel != null ? (
        <IconButton
          icon={copied ? 'check' : 'link'}
          label={copyLabel}
          pressed={copied}
          pressedLabel={copiedLabel ?? copyLabel}
          onClick={() => {
            navigator.clipboard
              .writeText(url)
              .then(() => setCopied(true))
              .catch(() => undefined);
          }}
        />
      ) : undefined}
    </div>
  );
}
