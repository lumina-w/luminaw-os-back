import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Heading,
  Input,
  Notice,
  Row,
  Select,
  StatusBadge,
  Text,
  TextLink,
  Textarea,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { useSyncState } from '../lib/outbox';
import { apiMessage, useWorkOptions } from '../lib/work';
import type {
  AlertSeverity,
  HubIntegration,
  IntegrationActivity,
  IntegrationHealth,
  IntegrationKind,
  Repository,
  RepositoryDetail,
} from '../types/api';

export const HEALTH_TONES: Record<IntegrationHealth, StatusTone> = {
  unknown: 'neutral',
  ok: 'success',
  degraded: 'warning',
  down: 'danger',
  unconfigured: 'neutral',
};

export const CI_TONES: Record<Repository['ci_status'], StatusTone> = {
  success: 'success',
  failure: 'danger',
  pending: 'info',
  unknown: 'neutral',
};

export const SEVERITY_TONES: Record<AlertSeverity, StatusTone> = {
  critical: 'danger',
  high: 'danger',
  medium: 'warning',
  low: 'info',
  unknown: 'neutral',
};

const KINDS: IntegrationKind[] = [
  'github',
  'vercel',
  'cloudflare',
  'hostinger',
  'anthropic',
  'email',
  'other',
];

export function useFetch<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const synced = useSyncState().revision;
  const shown = useRef<string | null>(null);

  useEffect(() => {
    if (url === null) return;
    const request = new AbortController();
    // A new address loads; the same one read again after a sync updates in place.
    if (shown.current !== url) setLoading(true);
    shown.current = url;
    setFailed(false);
    apiRequest<T>(url, { signal: request.signal })
      .then((body) => {
        if (!request.signal.aborted) setData(body);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [url, revision, synced]);

  return { data, loading, failed, reload: () => setRevision((previous) => previous + 1) };
}

/** Every integration with provider, scopes, credential reference, health and rate limit. */
export function HubIntegrationsPage() {
  const { locale, t } = useLanguage();
  const h = t.hub;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const { products } = useWorkOptions();
  const { data, loading, failed, reload } = useFetch<HubIntegration[]>('/api/v1/hub/integrations/');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<IntegrationKind>('github');
  const [credential, setCredential] = useState('');
  const [scopes, setScopes] = useState('');
  const [product, setProduct] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/api/v1/hub/integrations/', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          kind,
          credential_ref: credential.trim(),
          scopes: scopes
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
          product: product ? Number(product) : null,
          notes,
        }),
      });
      setOpen(false);
      reload();
    } catch (err) {
      setError(apiMessage(err, h.saveError));
    } finally {
      setSaving(false);
    }
  }

  async function refresh() {
    await apiRequest('/api/v1/hub/integrations/refresh/', { method: 'POST', body: '{}' });
    setQueued(true);
  }

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap justify-end gap-(--w-space-2)">
        <Button
          type="button"
          variant="secondary"
          icon="arrow-bend-down-right"
          onClick={() => void refresh()}
        >
          {h.refresh}
        </Button>
        <Button
          type="button"
          variant="secondary"
          icon="plus"
          onClick={() => {
            setName('');
            setKind('github');
            setCredential('');
            setScopes('');
            setProduct('');
            setNotes('');
            setError(null);
            setOpen(true);
          }}
        >
          {h.add}
        </Button>
      </div>
      {queued && <Notice tone="info">{h.refreshQueued}</Notice>}
      <Dialog
        className="m-auto"
        open={open}
        title={
          <Text as="span" variant="heading-sm">
            {h.add}
          </Text>
        }
        onClose={() => setOpen(false)}
      >
        <form className="w-form-layout mt-(--w-space-4)" onSubmit={create}>
          <div className="w-form-layout__fields">
            {error && <Notice tone="danger">{error}</Notice>}
            <Field label={h.name} required>
              {(control) => (
                <Input
                  {...control}
                  name="name"
                  maxLength={120}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              )}
            </Field>
            <Field label={h.kind}>
              {(control) => (
                <Select
                  {...control}
                  name="kind"
                  options={KINDS.map((value) => ({ value, label: h.kinds[value] }))}
                  emptyText={t.common.noOptions}
                  value={kind}
                  onValueChange={(next) => setKind(next as IntegrationKind)}
                />
              )}
            </Field>
            <Field label={h.credentialRef} helper={h.credentialHelp}>
              {(control) => (
                <Input
                  {...control}
                  name="credential_ref"
                  maxLength={130}
                  value={credential}
                  onChange={(event) => setCredential(event.target.value)}
                />
              )}
            </Field>
            <Field label={h.scopes}>
              {(control) => (
                <Input
                  {...control}
                  name="scopes"
                  value={scopes}
                  onChange={(event) => setScopes(event.target.value)}
                />
              )}
            </Field>
            <Field label={h.product}>
              {(control) => (
                <Select
                  {...control}
                  name="product"
                  options={[
                    { value: '', label: h.noProduct },
                    ...products.map((item) => ({ value: String(item.id), label: item.name })),
                  ]}
                  emptyText={t.common.noOptions}
                  value={product}
                  onValueChange={setProduct}
                />
              )}
            </Field>
            <Field label={h.notes}>
              {(control) => (
                <Textarea
                  {...control}
                  name="notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              )}
            </Field>
          </div>
          <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
            <Button type="button" variant="secondary" icon="x" onClick={() => setOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              icon="check"
              disabled={!name.trim()}
              disabledReason={t.common.completeFields}
              loading={saving}
              loadingLabel={t.work.saving}
            >
              {t.common.create}
            </Button>
          </div>
        </form>
      </Dialog>
      {loading ? (
        <LoadingPage />
      ) : failed ? (
        <Notice tone="danger">{h.loadError}</Notice>
      ) : !data || data.length === 0 ? (
        <EmptyState title={h.empty} />
      ) : (
        <div className="grid gap-(--w-space-4) lg:grid-cols-2">
          {data.map((item) => (
            <Card key={item.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  {item.name}
                </Heading>
                <StatusBadge tone={HEALTH_TONES[item.health]}>{h.health[item.health]}</StatusBadge>
              </div>
              <div className="flex flex-wrap gap-(--w-space-2)">
                <Badge>{h.kinds[item.kind]}</Badge>
                {item.product_name && <Badge>{item.product_name}</Badge>}
                {!item.enabled && <Badge>{t.common.paused}</Badge>}
              </div>
              {item.credential_ref && <Text variant="body-sm">{item.credential_ref}</Text>}
              {item.scopes.length > 0 && (
                <Text variant="caption" tone="secondary">
                  {item.scopes.join(', ')}
                </Text>
              )}
              {item.health_detail && <Text variant="caption">{item.health_detail}</Text>}
              <Text variant="caption" tone="secondary">
                {[
                  item.last_checked_at
                    ? h.lastChecked.replace('{date}', dates.format(new Date(item.last_checked_at)))
                    : h.neverChecked,
                  item.rate_limit_remaining !== null &&
                    item.rate_limit_reset_at &&
                    h.rateLimit
                      .replace('{remaining}', String(item.rate_limit_remaining))
                      .replace('{date}', dates.format(new Date(item.rate_limit_reset_at))),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/** The activity log of one integration at a time. */
export function IntegrationActivityPage() {
  const { locale, t } = useLanguage();
  const h = t.hub;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const integrations = useFetch<HubIntegration[]>('/api/v1/hub/integrations/');
  const [selected, setSelected] = useState('');
  const current = selected || String(integrations.data?.[0]?.id ?? '');
  const activity = useFetch<IntegrationActivity[]>(
    current ? `/api/v1/hub/integrations/${current}/activity/` : null,
  );

  if (integrations.loading) return <LoadingPage />;
  if (integrations.failed) return <Notice tone="danger">{h.loadError}</Notice>;
  if (!integrations.data || integrations.data.length === 0) return <EmptyState title={h.empty} />;

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap justify-end">
        <Field label={h.integration}>
          {(control) => (
            <Select
              {...control}
              name="integration"
              options={integrations.data!.map((item) => ({
                value: String(item.id),
                label: item.name,
              }))}
              emptyText={t.common.noOptions}
              value={current}
              onValueChange={setSelected}
            />
          )}
        </Field>
      </div>
      {activity.loading ? (
        <LoadingPage />
      ) : activity.failed ? (
        <Notice tone="danger">{h.loadError}</Notice>
      ) : !activity.data || activity.data.length === 0 ? (
        <EmptyState title={h.activityEmpty} />
      ) : (
        <Card>
          <ul>
            {activity.data.map((entry) => (
              <li key={entry.id}>
                <Row
                  label={dates.format(new Date(entry.created_at))}
                  className="flex-wrap wrap-anywhere"
                >
                  <div className="flex flex-wrap items-center gap-(--w-space-2)">
                    <StatusBadge tone={entry.ok ? 'success' : 'danger'}>{entry.action}</StatusBadge>
                    {entry.detail && <Text variant="caption">{entry.detail}</Text>}
                  </div>
                </Row>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

/** The GitHub snapshot: each repository with CI, PRs, release and alerts; the owner links it to a product. */
export function RepositoriesPage({ productId }: { productId?: number }) {
  const { locale, t } = useLanguage();
  const h = t.hub;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const { products } = useWorkOptions();
  const url = productId
    ? `/api/v1/hub/repositories/?product=${productId}`
    : '/api/v1/hub/repositories/';
  const { data, loading, failed, reload } = useFetch<Repository[]>(url);
  const [openId, setOpenId] = useState<number | null>(null);
  const detail = useFetch<RepositoryDetail>(openId ? `/api/v1/hub/repositories/${openId}/` : null);
  const [error, setError] = useState<string | null>(null);

  async function link(repo: Repository, product: string) {
    setError(null);
    try {
      await apiRequest(`/api/v1/hub/repositories/${repo.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ product: product ? Number(product) : null }),
      });
      reload();
    } catch (err) {
      setError(apiMessage(err, h.saveError));
    }
  }

  return (
    <div className="grid gap-(--w-space-6)">
      {error && <Notice tone="danger">{error}</Notice>}
      <Dialog
        className="m-auto"
        open={openId !== null}
        title={
          <Text as="span" variant="heading-sm">
            {detail.data?.full_name ?? ''}
          </Text>
        }
        onClose={() => setOpenId(null)}
      >
        {detail.loading || !detail.data ? (
          <LoadingPage />
        ) : (
          <div className="grid min-w-0 gap-(--w-space-4) pt-(--w-space-4) wrap-anywhere">
            <section className="grid gap-(--w-space-2)">
              <Heading level={3} variant="heading-xs">
                {h.pullRequests}
              </Heading>
              <ul className="grid gap-(--w-space-1)">
                {detail.data.pull_requests.map((pr) => (
                  <li key={pr.id}>
                    <TextLink href={pr.url} target="_blank" rel="noreferrer">
                      {`#${pr.number} ${pr.title}`}
                    </TextLink>
                  </li>
                ))}
              </ul>
            </section>
            <section className="grid gap-(--w-space-2)">
              <Heading level={3} variant="heading-xs">
                {h.alerts}
              </Heading>
              <ul className="grid gap-(--w-space-1)">
                {detail.data.alerts.map((alert) => (
                  <li key={alert.id} className="flex flex-wrap items-center gap-(--w-space-2)">
                    <StatusBadge tone={SEVERITY_TONES[alert.severity]}>
                      {h.severities[alert.severity]}
                    </StatusBadge>
                    <TextLink href={alert.url} target="_blank" rel="noreferrer">
                      {`${h.alertKinds[alert.kind]}: ${alert.summary}`}
                    </TextLink>
                  </li>
                ))}
              </ul>
            </section>
            <section className="grid gap-(--w-space-2)">
              <Heading level={3} variant="heading-xs">
                {h.dependencies}
              </Heading>
              <ul>
                {detail.data.dependencies.map((dependency) => (
                  <li key={dependency.name}>
                    <Row label={dependency.name}>
                      <Text variant="caption">{dependency.version}</Text>
                    </Row>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </Dialog>
      {loading ? (
        <LoadingPage />
      ) : failed ? (
        <Notice tone="danger">{h.loadError}</Notice>
      ) : !data || data.length === 0 ? (
        <EmptyState title={h.repositoriesEmpty} />
      ) : (
        <div className="grid gap-(--w-space-4) lg:grid-cols-2">
          {data.map((repo) => (
            <Card key={repo.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <TextLink href={repo.html_url} target="_blank" rel="noreferrer">
                  {repo.full_name}
                </TextLink>
                <StatusBadge tone={CI_TONES[repo.ci_status]}>
                  {`${h.ci.replace('{branch}', repo.ci_branch || repo.default_branch)}: ${h.ciStatus[repo.ci_status]}`}
                </StatusBadge>
              </div>
              <div className="flex flex-wrap gap-(--w-space-2)">
                <Badge>{h.openPrs.replace('{count}', String(repo.open_pr_count))}</Badge>
                <Badge>{h.openIssues.replace('{count}', String(repo.open_issue_count))}</Badge>
                {repo.latest_release && (
                  <Badge>{h.release.replace('{tag}', repo.latest_release)}</Badge>
                )}
                {(Object.entries(repo.alert_counts) as [AlertSeverity, number][]).map(
                  ([severity, count]) => (
                    <StatusBadge key={severity} tone={SEVERITY_TONES[severity]}>
                      {`${h.severities[severity]}: ${count}`}
                    </StatusBadge>
                  ),
                )}
              </div>
              {repo.synced_at && (
                <Text variant="caption" tone="secondary">
                  {h.synced.replace('{date}', dates.format(new Date(repo.synced_at)))}
                </Text>
              )}
              <div className="flex flex-wrap items-end justify-between gap-(--w-space-2)">
                {!productId && (
                  <Field label={h.product}>
                    {(control) => (
                      <Select
                        {...control}
                        name={`product-${repo.id}`}
                        options={[
                          { value: '', label: h.noProduct },
                          ...products.map((item) => ({
                            value: String(item.id),
                            label: item.name,
                          })),
                        ]}
                        emptyText={t.common.noOptions}
                        value={repo.product === null ? '' : String(repo.product)}
                        onValueChange={(next) => void link(repo, next)}
                      />
                    )}
                  </Field>
                )}
                <Button
                  type="button"
                  size="compact"
                  variant="secondary"
                  icon="arrow-square-out"
                  onClick={() => setOpenId(repo.id)}
                  aria-label={`${t.work.seeTask} ${repo.full_name}`}
                >
                  {t.work.seeTask}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
