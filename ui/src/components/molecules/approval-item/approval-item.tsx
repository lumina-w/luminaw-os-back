import type { ReactNode } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Heading, Text, type HeadingLevel } from '@/components/atoms/text/text';
import { Card } from '@/components/molecules/card/card';
import { cn } from '@/lib/cn';

export interface ApprovalItemProps {
  title: ReactNode;
  /** Who asks: a Byline or a name. */
  requester?: ReactNode;
  /** What changes, in a sentence or a diff. */
  summary?: ReactNode;
  /** Amount, dates, product. */
  meta?: ReactNode;
  /** A status badge; once decided, it replaces the buttons. */
  status?: ReactNode;
  /** Pending: shows the approve and reject buttons. */
  pending: boolean;
  approveLabel: string;
  rejectLabel: string;
  onApprove?: () => void;
  onReject?: () => void;
  /** The decision being sent. */
  deciding?: 'approve' | 'reject';
  decidingLabel?: string;
  level?: HeadingLevel;
  /** Extra content: the full proposal, the expense receipt. */
  children?: ReactNode;
  className?: string;
}

/** A change that waits on someone: who asks, what changes, approve or reject. */
export function ApprovalItem({
  title,
  requester,
  summary,
  meta,
  status,
  pending,
  approveLabel,
  rejectLabel,
  onApprove,
  onReject,
  deciding,
  decidingLabel,
  level = 3,
  children,
  className,
}: ApprovalItemProps) {
  return (
    <Card as="article" className={cn('w-approval-item', className)}>
      <div className="w-approval-item__head">
        <Heading level={level} variant="heading-xs">
          {title}
        </Heading>
        {status}
      </div>
      {requester && <div className="w-approval-item__requester">{requester}</div>}
      {summary && <Text variant="body-sm">{summary}</Text>}
      {meta && <div className="w-approval-item__meta">{meta}</div>}
      {children}
      {pending && (
        <div className="w-approval-item__actions">
          <Button
            type="button"
            variant="secondary"
            tone="danger"
            icon="x"
            size="compact"
            onClick={onReject}
            loading={deciding === 'reject'}
            loadingLabel={decidingLabel}
            disabled={deciding === 'approve'}
            disabledReason={decidingLabel ?? ''}
          >
            {rejectLabel}
          </Button>
          <Button
            type="button"
            icon="check"
            size="compact"
            onClick={onApprove}
            loading={deciding === 'approve'}
            loadingLabel={decidingLabel}
            disabled={deciding === 'reject'}
            disabledReason={decidingLabel ?? ''}
          >
            {approveLabel}
          </Button>
        </div>
      )}
    </Card>
  );
}
