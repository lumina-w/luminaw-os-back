import { useState } from 'react';
import {
  Badge,
  Card,
  EmptyState,
  Heading,
  Notice,
  Row,
  StatusBadge,
  Text,
  TextLink,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '@/components/layout/LoadingPage';
import { RecordCards } from '@/components/platform/RecordCards';
import {
  Moves,
  choices,
  useDates,
  useProductChoices,
  useRepositoryChoices,
} from '@/components/platform/shared';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import type {
  AvailabilityRow,
  DeployRequest,
  DeployWorkflow,
  ObservabilityLink,
  RestoreDrill,
} from '@/types/api';
import { useFetch } from '@/pages/HubPages';

const STATUS_TONES: Record<AvailabilityRow['status'], StatusTone> = {
  unknown: 'neutral',
  up: 'success',
  degraded: 'warning',
  down: 'danger',
};

function percent(value: number | null, none: string) {
  return value === null ? none : `${value}%`;
}

/** Uptime over a day, a week and a month, and response times, from the kept checks. */
export function AvailabilityPage() {
  const { t } = useLanguage();
  const o = t.phase3.operations;
  const { data, loading, failed } = useFetch<AvailabilityRow[]>('/api/v1/platform/availability/');
  if (loading) return <LoadingPage />;
  if (failed || !Array.isArray(data)) return <Notice tone="danger">{t.work.loadError}</Notice>;
  const monitored = data.filter((row) => row.availability !== null);
  if (monitored.length === 0) return <EmptyState title={o.noChecks} />;
  return (
    <div className="grid gap-(--w-space-4) lg:grid-cols-2">
      {monitored.map((row) => (
        <Card key={row.id} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
          <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
            <Heading level={2} variant="heading-xs">
              {row.name}
            </Heading>
            <StatusBadge tone={STATUS_TONES[row.status]}>{o.status[row.status]}</StatusBadge>
          </div>
          <div className="flex flex-wrap gap-(--w-space-2)">
            {row.product && <Badge>{row.product}</Badge>}
            <Badge>{row.environment}</Badge>
          </div>
          {row.availability && (
            <>
              <Row label={o.uptimeDay}>
                <Text variant="body-sm">{percent(row.availability.day, o.noData)}</Text>
              </Row>
              <Row label={o.uptimeWeek}>
                <Text variant="body-sm">{percent(row.availability.week, o.noData)}</Text>
              </Row>
              <Row label={o.uptimeMonth}>
                <Text variant="body-sm">{percent(row.availability.month, o.noData)}</Text>
              </Row>
              <Row label={o.response}>
                <Text variant="body-sm">
                  {row.availability.avg_ms_week === null
                    ? o.noData
                    : o.responseRow
                        .replace('{avg}', String(row.availability.avg_ms_week))
                        .replace('{p95}', String(row.availability.p95_ms_week))}
                </Text>
              </Row>
              <Text variant="caption" tone="secondary">
                {o.checks.replace('{count}', String(row.availability.checks_month))}
              </Text>
            </>
          )}
        </Card>
      ))}
    </div>
  );
}

/** Backups with their interval, the last run and restore drills; overdue ones raise alerts. */
export function BackupsPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const o = t.phase3.operations;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const [revision, setRevision] = useState(0);
  const { data, loading, failed, reload } = useFetch<AvailabilityRow[]>(
    '/api/v1/platform/availability/',
  );
  if (loading) return <LoadingPage />;
  if (failed || !Array.isArray(data)) return <Notice tone="danger">{t.work.loadError}</Notice>;
  const backups = data.filter((row) => row.backup !== null);
  const refresh = () => {
    reload();
    setRevision((previous) => previous + 1);
  };
  return (
    <div className="grid gap-(--w-space-8)">
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {o.backups}
        </Heading>
        {backups.length === 0 ? (
          <EmptyState title={o.noBackups} />
        ) : (
          <div className="grid gap-(--w-space-4) lg:grid-cols-2">
            {backups.map((row) =>
              row.backup ? (
                <Card key={row.id} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
                  <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                    <Heading level={3} variant="heading-xs">
                      {row.name}
                    </Heading>
                    {row.backup.backup_ok !== null && (
                      <StatusBadge tone={row.backup.backup_ok ? 'success' : 'danger'}>
                        {row.backup.backup_ok ? o.backupOk : o.backupLate}
                      </StatusBadge>
                    )}
                  </div>
                  {row.backup.every_hours && (
                    <Row label={o.every}>
                      <Text variant="body-sm">
                        {o.everyHours.replace('{hours}', String(row.backup.every_hours))}
                      </Text>
                    </Row>
                  )}
                  <Row label={o.lastBackup}>
                    <Text variant="body-sm">
                      {row.backup.last_backup_at ? dates.when(row.backup.last_backup_at) : o.never}
                    </Text>
                  </Row>
                  <Row label={o.lastDrill}>
                    <Text variant="body-sm">
                      {row.backup.last_drill
                        ? `${o.outcomes[row.backup.last_drill.outcome]} · ${dates.day(row.backup.last_drill.at)}`
                        : o.never}
                    </Text>
                  </Row>
                  {row.backup.drill_due && (
                    <Row label={o.drillDue}>
                      <Text variant="body-sm">{dates.day(row.backup.drill_due)}</Text>
                    </Row>
                  )}
                  {owner && (
                    <Moves
                      onDone={refresh}
                      moves={[
                        {
                          key: 'done',
                          label: o.recordBackup,
                          url: `/api/v1/platform/resources/${row.id}/backup-done/`,
                        },
                      ]}
                    />
                  )}
                </Card>
              ) : null,
            )}
          </div>
        )}
      </section>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {o.drills}
        </Heading>
        <RecordCards<RestoreDrill>
          url="/api/v1/platform/restore-drills/"
          createUrl="/api/v1/platform/restore-drills/"
          createLabel={o.addDrill}
          revision={revision}
          initial={{ outcome: 'passed' }}
          fields={[
            {
              name: 'resource',
              label: o.resource,
              kind: 'select',
              required: true,
              numeric: true,
              options: backups.map((row) => ({ value: String(row.id), label: row.name })),
            },
            { name: 'outcome', label: o.outcome, kind: 'select', options: choices(o.outcomes) },
            { name: 'duration_minutes', label: o.minutes, kind: 'number', numeric: true },
            { name: 'evidence_url', label: o.evidence, kind: 'url', max: 300 },
            { name: 'notes', label: o.notes, kind: 'textarea' },
          ]}
          emptyText={o.noDrills}
          render={(drill) => ({
            title: drill.resource_name,
            badge: (
              <StatusBadge tone={drill.outcome === 'passed' ? 'success' : 'danger'}>
                {o.outcomes[drill.outcome]}
              </StatusBadge>
            ),
            body: (
              <>
                <Text variant="caption" tone="secondary">
                  {[
                    dates.when(drill.performed_at),
                    drill.performed_by_name,
                    drill.duration_minutes !== null &&
                      o.minutesRow.replace('{minutes}', String(drill.duration_minutes)),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                {drill.notes && <Text variant="body-sm">{drill.notes}</Text>}
                {drill.evidence_url && (
                  <TextLink href={drill.evidence_url} target="_blank" rel="noreferrer">
                    {o.evidence}
                  </TextLink>
                )}
              </>
            ),
          })}
        />
      </section>
    </div>
  );
}

export function ObservabilityPage() {
  const { t } = useLanguage();
  const o = t.phase3.operations;
  const products = useProductChoices(o.noProduct);
  return (
    <RecordCards<ObservabilityLink>
      url="/api/v1/platform/observability/"
      createUrl="/api/v1/platform/observability/"
      createLabel={o.addLink}
      initial={{ kind: 'logs' }}
      fields={[
        { name: 'label', label: o.label, required: true, max: 120 },
        { name: 'url', label: o.url, kind: 'url', required: true, max: 300 },
        { name: 'kind', label: o.kind, kind: 'select', options: choices(o.linkKinds) },
        { name: 'product', label: o.product, kind: 'select', options: products, numeric: true },
      ]}
      emptyText={o.noLinks}
      render={(link) => ({
        title: (
          <TextLink href={link.url} target="_blank" rel="noreferrer">
            {link.label}
          </TextLink>
        ),
        badge: <Badge>{o.linkKinds[link.kind]}</Badge>,
        body: (
          <Text variant="caption" tone="secondary">
            {[link.product_name, link.resource_name].filter(Boolean).join(' · ') || o.company}
          </Text>
        ),
      })}
    />
  );
}

const REQUEST_TONES: Record<DeployRequest['status'], StatusTone> = {
  pending: 'warning',
  approved: 'info',
  dispatched: 'success',
  rejected: 'neutral',
  failed: 'danger',
};

/** Approved workflows and deploy or rollback requests; production waits for the owner's approval. */
export function DeploysPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const o = t.phase3.operations;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const repositories = useRepositoryChoices();
  const workflows = useFetch<DeployWorkflow[]>('/api/v1/platform/deploy-workflows/');
  const active = (Array.isArray(workflows.data) ? workflows.data : []).filter(
    (item) => item.active,
  );
  return (
    <div className="grid gap-(--w-space-8)">
      <Notice tone="info">{o.deployRule}</Notice>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {o.requests}
        </Heading>
        <RecordCards<DeployRequest>
          url="/api/v1/platform/deploys/"
          createUrl="/api/v1/platform/deploys/"
          createLabel={o.requestDeploy}
          fields={[
            {
              name: 'workflow',
              label: o.workflow,
              kind: 'select',
              required: true,
              numeric: true,
              options: active.map((item) => ({
                value: String(item.id),
                label: `${item.name} (${o.environments[item.environment]})`,
              })),
            },
            { name: 'ref', label: o.ref, max: 100, helper: o.refHelp },
            { name: 'reason', label: o.reason, kind: 'textarea' },
          ]}
          emptyText={o.noRequests}
          render={(item, reload) => ({
            title: `${o.kinds[item.kind]} ${item.repository_name} → ${o.environments[item.environment]}`,
            badge: (
              <StatusBadge tone={REQUEST_TONES[item.status]}>
                {o.requestStatus[item.status]}
              </StatusBadge>
            ),
            body: (
              <>
                <Text variant="body-sm">{`${item.workflow_name} · ${item.ref}`}</Text>
                {item.reason && <Text variant="body-sm">{item.reason}</Text>}
                <Text variant="caption" tone="secondary">
                  {[
                    o.requestedBy.replace('{name}', item.requested_by_name ?? ''),
                    dates.when(item.created_at),
                    item.approved_by_name && o.decidedBy.replace('{name}', item.approved_by_name),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                {item.error && <Notice tone="danger">{item.error}</Notice>}
                {owner && item.status === 'pending' && (
                  <Moves
                    onDone={reload}
                    moves={[
                      {
                        key: 'approve',
                        label: o.approve,
                        url: `/api/v1/platform/deploys/${item.id}/approve/`,
                        primary: true,
                      },
                      {
                        key: 'reject',
                        label: o.reject,
                        url: `/api/v1/platform/deploys/${item.id}/reject/`,
                        icon: 'x',
                      },
                    ]}
                  />
                )}
              </>
            ),
          })}
        />
      </section>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {o.workflows}
        </Heading>
        <RecordCards<DeployWorkflow>
          url="/api/v1/platform/deploy-workflows/"
          createUrl="/api/v1/platform/deploy-workflows/"
          createLabel={o.addWorkflow}
          onCreated={workflows.reload}
          initial={{ kind: 'deploy', environment: 'staging' }}
          fields={[
            { name: 'name', label: o.label, required: true, max: 120 },
            {
              name: 'repository',
              label: o.repository,
              kind: 'select',
              required: true,
              numeric: true,
              options: repositories,
            },
            {
              name: 'workflow_file',
              label: o.workflowFile,
              required: true,
              max: 120,
              helper: o.workflowFileHelp,
            },
            { name: 'kind', label: o.kind, kind: 'select', options: choices(o.kinds) },
            {
              name: 'environment',
              label: o.environment,
              kind: 'select',
              options: choices(o.environments),
            },
            { name: 'default_ref', label: o.defaultRef, max: 100 },
          ]}
          emptyText={o.noWorkflows}
          render={(item) => ({
            title: item.name,
            badge: <Badge>{o.environments[item.environment]}</Badge>,
            body: (
              <Text variant="body-sm">
                {[item.repository_name, item.workflow_file, o.kinds[item.kind], item.default_ref]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            ),
          })}
        />
      </section>
    </div>
  );
}
