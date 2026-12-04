import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Heading,
  Notice,
  Row,
  StatusBadge,
  Text,
  Textarea,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Approval, ApprovalStatus } from '../types/api';

export type ApprovalsView = 'pending' | 'mine' | 'history';

type Decision = { approval: Approval; verdict: 'approve' | 'reject' };

const STATUS_TONES: Record<ApprovalStatus, 'warning' | 'success' | 'danger'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

function display(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/** Fields the request would set, with their value before the change when there was one. */
function changes(approval: Approval): { field: string; before: unknown; after: unknown }[] {
  return Object.entries(approval.payload)
    .filter(([field, after]) => JSON.stringify(after) !== JSON.stringify(approval.before?.[field]))
    .map(([field, after]) => ({ field, before: approval.before?.[field], after }));
}

export function ApprovalsPage({ view }: { view: ApprovalsView }) {
  const { auth } = useAuth();
  const { locale, t } = useLanguage();
  const a = t.approvals;
  const isOwner = auth.user?.role === 'owner';
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

  const [items, setItems] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [note, setNote] = useState('');
  const [deciding, setDeciding] = useState(false);
  const [error, setError] = useState<'decideInvalid' | 'decideTaken' | 'decideError' | null>(null);

  useEffect(() => {
    const request = new AbortController();
    const query = view === 'pending' ? '?status=pending' : '';
    apiRequest<Approval[]>(`/api/v1/approvals/${query}`, { signal: request.signal })
      .then((approvals) => {
        if (request.signal.aborted) return;
        setItems(
          approvals.filter((approval) =>
            view === 'mine'
              ? approval.requested_by === auth.user?.id
              : view === 'history'
                ? approval.status !== 'pending'
                : true,
          ),
        );
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadFailed(true);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [view, revision, auth.user?.id]);

  function open(approval: Approval, verdict: Decision['verdict']) {
    setDecision({ approval, verdict });
    setNote('');
    setError(null);
  }

  async function decide() {
    if (!decision || deciding) return;
    setDeciding(true);
    setError(null);
    try {
      await apiRequest<Approval>(`/api/v1/approvals/${decision.approval.id}/${decision.verdict}/`, {
        method: 'POST',
        body: JSON.stringify({ note: note.trim() }),
      });
      setDecision(null);
      setLoading(true);
      setRevision((previous) => previous + 1);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      setError(status === 400 ? 'decideInvalid' : status === 409 ? 'decideTaken' : 'decideError');
    } finally {
      setDeciding(false);
    }
  }

  if (loading) return <LoadingPage />;
  if (loadFailed) return <Notice tone="danger">{a.loadError}</Notice>;
  if (items.length === 0) return <EmptyState title={a.empty[view]} />;

  return (
    <div className="grid gap-(--w-space-4)">
      {decision && (
        <Dialog
          className="m-auto"
          open
          title={
            <Text as="span" variant="heading-sm">
              {decision.verdict === 'approve' ? a.approveTitle : a.rejectTitle}
            </Text>
          }
          onClose={() => setDecision(null)}
        >
          <div className="w-form-layout mt-(--w-space-4)">
            <div className="w-form-layout__fields">
              {error && <Notice tone="danger">{a[error]}</Notice>}
              <Field label={a.note}>
                {(control) => (
                  <Textarea
                    {...control}
                    name="note"
                    maxLength={2000}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                )}
              </Field>
            </div>
            <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
              <Button type="button" variant="secondary" icon="x" onClick={() => setDecision(null)}>
                {t.common.cancel}
              </Button>
              <Button
                type="button"
                icon="check"
                loading={deciding}
                loadingLabel={a.deciding}
                onClick={() => void decide()}
              >
                {decision.verdict === 'approve' ? a.approve : a.reject}
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {items.map((approval) => {
        const fieldChanges = changes(approval);
        return (
          <Card key={approval.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
            <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
              <Heading level={2} variant="heading-xs">
                {a.title
                  .replace('{action}', a.actions[approval.action])
                  .replace('{resource}', a.resources[approval.resource] ?? approval.resource)}
              </Heading>
              <StatusBadge tone={STATUS_TONES[approval.status]}>
                {a.statuses[approval.status]}
              </StatusBadge>
            </div>
            <div className="flex flex-wrap items-center gap-(--w-space-2)">
              {approval.object_label && <Text variant="body-sm">{approval.object_label}</Text>}
              {approval.product_name && <Badge>{approval.product_name}</Badge>}
            </div>
            <Text variant="caption" tone="secondary">
              {a.requestedBy
                .replace('{name}', approval.requested_by_name ?? '-')
                .replace('{date}', dates.format(new Date(approval.created_at)))}
            </Text>
            {approval.action === 'delete' ? (
              <Text variant="body-sm">{a.deletes}</Text>
            ) : fieldChanges.length === 0 ? (
              <Text variant="body-sm" tone="secondary">
                {a.noChanges}
              </Text>
            ) : (
              <ul>
                {fieldChanges.map((change) => (
                  <li key={change.field}>
                    <Row label={change.field} className="flex-wrap wrap-anywhere">
                      <Text variant="body-sm">
                        {approval.action === 'update'
                          ? `${display(change.before)} → ${display(change.after)}`
                          : display(change.after)}
                      </Text>
                    </Row>
                  </li>
                ))}
              </ul>
            )}
            {approval.status !== 'pending' && (
              <Text variant="caption" tone="secondary">
                {a.decidedBy
                  .replace('{name}', approval.decided_by_name ?? '-')
                  .replace(
                    '{date}',
                    approval.decided_at ? dates.format(new Date(approval.decided_at)) : '-',
                  )}
                {approval.decision_note && `: ${approval.decision_note}`}
              </Text>
            )}
            {isOwner && approval.status === 'pending' && (
              <div
                className="flex flex-wrap gap-(--w-space-2)"
                role="group"
                aria-label={t.common.actions}
              >
                <Button type="button" icon="check" onClick={() => open(approval, 'approve')}>
                  {a.approve}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  icon="x"
                  onClick={() => open(approval, 'reject')}
                >
                  {a.reject}
                </Button>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
