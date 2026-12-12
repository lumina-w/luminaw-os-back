import type { ReactNode } from 'react';
import { Avatar } from '@/components/atoms/avatar/avatar';
import { Heading, Text } from '@/components/atoms/text/text';
import { EmptyState } from '@/components/molecules/empty-state/empty-state';
import { Row } from '@/components/molecules/row/row';
import { cn } from '@/lib/cn';

export type InvitationStatus = 'valid' | 'expired' | 'used' | 'invalid';

export interface InvitationFact {
  id: string;
  label: ReactNode;
  value: ReactNode;
}

export interface InvitationProps {
  status: InvitationStatus;
  /** "Ana Restrepo invited you to Lúmina W OS". */
  title: ReactNode;
  description?: ReactNode;
  inviter?: { name: string; src?: string };
  /** Role, workspace, expiry. */
  facts?: readonly InvitationFact[];
  /** The sign-up or accept form, shown while the invitation is valid. */
  children?: ReactNode;
  /** Copy for an invitation that cannot be used. */
  unavailable?: { title: ReactNode; description?: ReactNode; action?: ReactNode };
  className?: string;
}

/**
 * Landing of an invitation link: who invited, to what and with which role, then the form that
 * accepts it. An expired, used or unknown link shows `unavailable` instead.
 */
export function Invitation({
  status,
  title,
  description,
  inviter,
  facts,
  children,
  unavailable,
  className,
}: InvitationProps) {
  if (status !== 'valid' && unavailable != null) {
    return (
      <div className={cn('w-invitation', className)} data-status={status}>
        <EmptyState
          level={1}
          title={unavailable.title}
          description={unavailable.description}
          action={unavailable.action}
        />
      </div>
    );
  }
  return (
    <div className={cn('w-invitation', className)} data-status={status}>
      <header className="w-invitation__header">
        {inviter != null ? (
          <span aria-hidden="true">
            {inviter.src != null ? (
              <Avatar alt={inviter.name} name={inviter.name} src={inviter.src} size="lg" />
            ) : (
              <Avatar name={inviter.name} size="lg" />
            )}
          </span>
        ) : undefined}
        <Heading level={1} variant="heading-lg">
          {title}
        </Heading>
        {description != null ? (
          <Text as="div" tone="secondary">
            {description}
          </Text>
        ) : undefined}
      </header>
      {facts != null && facts.length > 0 ? (
        <div className="w-invitation__facts">
          {facts.map((fact) => (
            <Row key={fact.id} label={fact.label}>
              {fact.value}
            </Row>
          ))}
        </div>
      ) : undefined}
      {children}
    </div>
  );
}
