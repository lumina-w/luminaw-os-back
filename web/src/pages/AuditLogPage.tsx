import { useEffect, useState } from 'react';
import {
  Badge,
  Card,
  EmptyState,
  Field,
  Heading,
  Notice,
  Row,
  Select,
  Text,
  TextLink,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import type { ChangeAction, ChangeRecord } from '../types/api';

const ACTIONS: ChangeAction[] = [
  'create',
  'update',
  'delete',
  'request',
  'approve',
  'reject',
  'invite',
  'revoke',
  'accept',
  'suspend',
  'reactivate',
  'export',
];

function display(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  return typeof value === 'string' ? value : JSON.stringify(value);
}

export function AuditLogPage() {
  const { locale, t } = useLanguage();
  const a = t.audit;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

  const [records, setRecords] = useState<ChangeRecord[]>([]);
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    const query = new URLSearchParams({ limit: '200' });
    if (action) query.set('action', action);
    apiRequest<ChangeRecord[]>(`/api/v1/audit/?${query}`, { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setRecords(data);
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadFailed(true);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [action]);

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-end justify-end gap-(--w-space-4)">
        <TextLink href={`/api/v1/audit/export/${action ? `?action=${action}` : ''}`} download>
          {a.exportCsv}
        </TextLink>
        <Field label={a.filterAction}>
          {(control) => (
            <Select
              {...control}
              name="action"
              options={[
                { value: '', label: a.allActions },
                ...ACTIONS.map((value) => ({ value, label: a.actions[value] })),
              ]}
              emptyText={t.common.noOptions}
              value={action}
              onValueChange={(next) => {
                setLoading(true);
                setLoadFailed(false);
                setAction(next);
              }}
            />
          )}
        </Field>
      </div>
      {loading ? (
        <LoadingPage />
      ) : loadFailed ? (
        <Notice tone="danger">{a.loadError}</Notice>
      ) : records.length === 0 ? (
        <EmptyState title={a.empty} />
      ) : (
        <div className="grid gap-(--w-space-4)">
          {records.map((entry) => {
            const fields = Object.entries(entry.changes);
            return (
              <Card key={entry.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
                <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                  <Heading level={2} variant="heading-xs">
                    {a.title
                      .replace('{action}', a.actions[entry.action])
                      .replace('{object}', a.objects[entry.object_type] ?? entry.object_type)}
                  </Heading>
                  <div className="flex flex-wrap gap-(--w-space-2)">
                    {entry.actor_kind === 'agent' && <Badge>{t.agents.agentBadge}</Badge>}
                    {entry.product_name && <Badge>{entry.product_name}</Badge>}
                  </div>
                </div>
                {entry.object_label && <Text variant="body-sm">{entry.object_label}</Text>}
                <Text variant="caption" tone="secondary">
                  {a.by
                    .replace('{name}', entry.actor_label)
                    .replace('{date}', dates.format(new Date(entry.created_at)))}
                </Text>
                {fields.length > 0 && (
                  <ul>
                    {fields.map(([field, change]) => (
                      <li key={field}>
                        <Row label={field} className="flex-wrap wrap-anywhere">
                          <Text variant="body-sm">
                            {`${display(change.before)} → ${display(change.after)}`}
                          </Text>
                        </Row>
                      </li>
                    ))}
                  </ul>
                )}
                {entry.note && (
                  <Text variant="caption" tone="secondary">
                    {a.note.replace('{note}', entry.note)}
                  </Text>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
