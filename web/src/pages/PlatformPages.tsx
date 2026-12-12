import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Heading,
  Notice,
  Row,
  Select,
  Stat,
  StatusBadge,
  Text,
  TextLink,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '@/components/layout/LoadingPage';
import { RecordCards, type FieldSpec } from '@/components/platform/RecordCards';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { apiRequest } from '@/lib/api';
import { apiMessage, useWorkOptions } from '@/lib/work';
import type {
  ChecklistRow,
  CostSummary,
  CredentialRecord,
  DesignSystemRecord,
  EngineeringRow,
  Incident,
  InfraResource,
  OpsAlert,
  ProductPlatform,
  SecurityAlert,
  SubscriptionRecord,
} from '@/types/api';
import { CI_TONES, SEVERITY_TONES, useFetch } from '@/pages/HubPages';
import { IncidentTimeline } from '@/pages/SecurityPages';

const RESOURCE_TONES: Record<InfraResource['status'], StatusTone> = {
  unknown: 'neutral',
  up: 'success',
  degraded: 'warning',
  down: 'danger',
};
const OPS_TONES: Record<string, StatusTone> = {
  critical: 'danger',
  high: 'danger',
  medium: 'warning',
  low: 'info',
  sev1: 'danger',
  sev2: 'warning',
  sev3: 'info',
};
const CHECK_TONES: Record<ChecklistRow['status'], StatusTone> = {
  unknown: 'neutral',
  pass: 'success',
  fail: 'danger',
};

function useFormat() {
  const { locale } = useLanguage();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const days = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  return {
    when: (value: string) => dates.format(new Date(value)),
    day: (value: string) =>
      days.format(new Date(value.length === 10 ? `${value}T12:00:00` : value)),
  };
}

function useProductOptions(blank: string) {
  const { products } = useWorkOptions();
  return [
    { value: '', label: blank },
    ...products.map((product) => ({ value: String(product.id), label: product.name })),
  ];
}

function ProductFilter({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const { t } = useLanguage();
  const options = useProductOptions(t.platform.allProducts);
  return (
    <Field label={t.platform.product}>
      {(control) => (
        <Select
          {...control}
          name="product-filter"
          options={options}
          emptyText={t.common.noOptions}
          value={value}
          onValueChange={onChange}
        />
      )}
    </Field>
  );
}

function choices(map: Record<string, string>) {
  return Object.entries(map).map(([value, label]) => ({ value, label }));
}

/** Infrastructure inventory, live status or domains and certificates, filterable by product. */
export function ResourcesPage({ view }: { view: 'inventory' | 'status' | 'domains' }) {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const p = t.platform;
  const f = useFormat();
  const [product, setProduct] = useState('');
  const [error, setError] = useState<string | null>(null);
  const productOptions = useProductOptions(p.noProduct);
  const fields: FieldSpec[] = [
    { name: 'name', label: p.name, required: true, max: 160 },
    { name: 'kind', label: p.kind, kind: 'select', options: choices(p.kinds), required: true },
    { name: 'provider', label: p.provider, kind: 'select', options: choices(p.providers) },
    {
      name: 'environment',
      label: p.environment,
      kind: 'select',
      options: choices(p.environments),
    },
    { name: 'product', label: p.product, kind: 'select', options: productOptions, numeric: true },
    { name: 'url', label: p.url, kind: 'url', max: 300 },
    { name: 'identifier', label: p.identifier, max: 120 },
    { name: 'notes', label: p.notes, kind: 'textarea' },
  ];

  async function checkNow(resource: InfraResource, reload: () => void) {
    setError(null);
    try {
      await apiRequest(`/api/v1/platform/resources/${resource.id}/check/`, {
        method: 'POST',
        body: '{}',
      });
      reload();
    } catch (err) {
      setError(apiMessage(err, t.work.actionError));
    }
  }

  return (
    <div className="grid gap-(--w-space-4)">
      {error && <Notice tone="danger">{error}</Notice>}
      <RecordCards<InfraResource>
        url={`/api/v1/platform/resources/${product ? `?product=${product}` : ''}`}
        createUrl={view === 'inventory' ? '/api/v1/platform/resources/' : undefined}
        createLabel={p.addResource}
        fields={fields}
        initial={{ environment: 'production', provider: 'other', kind: 'service' }}
        emptyText={view === 'domains' ? p.emptyDomains : p.emptyResources}
        filter={
          view === 'domains'
            ? (item) => item.kind === 'domain' || Boolean(item.certificate_expires_at)
            : undefined
        }
        toolbar={<ProductFilter value={product} onChange={setProduct} />}
        render={(item, reload) => ({
          title: item.name,
          badge: (
            <StatusBadge tone={RESOURCE_TONES[item.status]}>{p.statuses[item.status]}</StatusBadge>
          ),
          body: (
            <>
              <div className="flex flex-wrap gap-(--w-space-2)">
                <Badge>{item.product_name ?? p.noProduct}</Badge>
                <Badge>{p.environments[item.environment] ?? item.environment}</Badge>
                <Badge>{p.kinds[item.kind] ?? item.kind}</Badge>
                <Badge>{p.providers[item.provider] ?? item.provider}</Badge>
              </div>
              {item.url && (
                <TextLink href={item.url} target="_blank" rel="noreferrer">
                  {item.url}
                </TextLink>
              )}
              {view !== 'inventory' && item.status_detail && (
                <Text variant="caption">{item.status_detail}</Text>
              )}
              <Text variant="caption" tone="secondary">
                {[
                  item.checked_at
                    ? p.checked.replace('{date}', f.when(item.checked_at))
                    : p.neverChecked,
                  item.response_ms !== null &&
                    p.responseMs.replace('{ms}', String(item.response_ms)),
                  item.certificate_expires_at &&
                    p.certificate.replace('{date}', f.day(item.certificate_expires_at)),
                  item.domain_expires_at &&
                    p.domainUntil.replace('{date}', f.day(item.domain_expires_at)),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {auth.user?.role === 'owner' && (
                <div>
                  <Button
                    type="button"
                    size="compact"
                    variant="secondary"
                    icon="arrow-bend-down-right"
                    onClick={() => void checkNow(item, reload)}
                    aria-label={`${p.checkNow} ${item.name}`}
                  >
                    {p.checkNow}
                  </Button>
                </div>
              )}
            </>
          ),
        })}
      />
    </div>
  );
}

/** Operations alerts: downtime, expiry, rotation, renewal and drift. */
export function OpsAlertsPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const p = t.platform;
  const f = useFormat();
  const [openOnly, setOpenOnly] = useState('1');

  async function resolve(alert: OpsAlert, reload: () => void) {
    await apiRequest(`/api/v1/platform/alerts/${alert.id}/resolve/`, {
      method: 'POST',
      body: '{}',
    });
    reload();
  }

  return (
    <RecordCards<OpsAlert>
      url={`/api/v1/platform/alerts/${openOnly ? '?open=1' : ''}`}
      emptyText={p.emptyAlerts}
      toolbar={
        <Field label={p.status}>
          {(control) => (
            <Select
              {...control}
              name="open"
              options={[
                { value: '1', label: p.openOnly },
                { value: '', label: p.showAll },
              ]}
              emptyText={t.common.noOptions}
              value={openOnly}
              onValueChange={setOpenOnly}
            />
          )}
        </Field>
      }
      render={(alert, reload) => ({
        title: alert.title,
        badge: (
          <StatusBadge tone={OPS_TONES[alert.severity]}>{p.severities[alert.severity]}</StatusBadge>
        ),
        body: (
          <>
            <div className="flex flex-wrap gap-(--w-space-2)">
              <Badge>{p.alertKinds[alert.kind] ?? alert.kind}</Badge>
              {alert.product_name && <Badge>{alert.product_name}</Badge>}
            </div>
            {alert.detail && <Text variant="body-sm">{alert.detail}</Text>}
            <Text variant="caption" tone="secondary">
              {alert.resolved_at
                ? p.resolvedAt.replace('{date}', f.when(alert.resolved_at))
                : p.openedAt.replace('{date}', f.when(alert.opened_at))}
            </Text>
            {!alert.resolved_at && auth.user?.role === 'owner' && (
              <div>
                <Button
                  type="button"
                  size="compact"
                  variant="secondary"
                  icon="check"
                  onClick={() => void resolve(alert, reload)}
                  aria-label={`${p.resolve} ${alert.title}`}
                >
                  {p.resolve}
                </Button>
              </div>
            )}
          </>
        ),
      })}
    />
  );
}

/** Security alerts from GitHub (Dependabot, code scanning, secret scanning), per repository. */
export function SecurityAlertsPage() {
  const { t } = useLanguage();
  const h = t.hub;
  const f = useFormat();
  const [product, setProduct] = useState('');
  return (
    <RecordCards<SecurityAlert>
      url={`/api/v1/hub/alerts/${product ? `?product=${product}` : ''}`}
      emptyText={t.platform.emptyAlerts}
      toolbar={<ProductFilter value={product} onChange={setProduct} />}
      render={(alert) => ({
        title: alert.summary,
        badge: (
          <StatusBadge tone={SEVERITY_TONES[alert.severity]}>
            {h.severities[alert.severity]}
          </StatusBadge>
        ),
        body: (
          <>
            <div className="flex flex-wrap gap-(--w-space-2)">
              <Badge>{h.alertKinds[alert.kind]}</Badge>
              <Badge>{alert.repository_name}</Badge>
            </div>
            <TextLink href={alert.url} target="_blank" rel="noreferrer">
              {`#${alert.number}`}
            </TextLink>
            <Text variant="caption" tone="secondary">
              {t.platform.openedAt.replace('{date}', f.when(alert.opened_at))}
            </Text>
          </>
        ),
      })}
    />
  );
}

/** The minimum security checklist of one product. */
export function ChecklistPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const { products } = useWorkOptions();
  const p = t.platform;
  const f = useFormat();
  const [product, setProduct] = useState('');
  const [error, setError] = useState<string | null>(null);
  const current = product || String(products[0]?.id ?? '');

  async function answer(row: ChecklistRow, status: string, reload: () => void) {
    setError(null);
    try {
      await apiRequest('/api/v1/platform/checklist/', {
        method: 'POST',
        body: JSON.stringify({
          product: row.product,
          key: row.key,
          status,
          evidence_url: row.evidence_url,
          notes: row.notes,
        }),
      });
      reload();
    } catch (err) {
      setError(apiMessage(err, t.work.actionError));
    }
  }

  if (!current) return <EmptyState title={t.common.empty} />;

  return (
    <div className="grid gap-(--w-space-4)">
      {error && <Notice tone="danger">{error}</Notice>}
      <RecordCards<ChecklistRow>
        url={`/api/v1/platform/checklist/?product=${current}`}
        emptyText={t.common.empty}
        toolbar={
          <Field label={p.product}>
            {(control) => (
              <Select
                {...control}
                name="checklist-product"
                options={products.map((item) => ({ value: String(item.id), label: item.name }))}
                emptyText={t.common.noOptions}
                value={current}
                onValueChange={setProduct}
              />
            )}
          </Field>
        }
        render={(row, reload) => ({
          title: row.label,
          badge: (
            <StatusBadge tone={CHECK_TONES[row.status]}>
              {row.status === 'pass' ? p.pass : row.status === 'fail' ? p.fail : p.unknownStatus}
            </StatusBadge>
          ),
          body: (
            <>
              {row.checked_at && row.checked_by_name && (
                <Text variant="caption" tone="secondary">
                  {p.checkedBy
                    .replace('{name}', row.checked_by_name)
                    .replace('{date}', f.when(row.checked_at))}
                </Text>
              )}
              {auth.user?.role === 'owner' && (
                <div className="flex flex-wrap gap-(--w-space-2)">
                  <Button
                    type="button"
                    size="compact"
                    variant="secondary"
                    icon="check"
                    onClick={() => void answer(row, 'pass', reload)}
                    aria-label={`${p.pass}: ${row.label}`}
                  >
                    {p.pass}
                  </Button>
                  <Button
                    type="button"
                    size="compact"
                    variant="ghost"
                    icon="x"
                    onClick={() => void answer(row, 'fail', reload)}
                    aria-label={`${p.fail}: ${row.label}`}
                  >
                    {p.fail}
                  </Button>
                </div>
              )}
            </>
          ),
        })}
      />
    </div>
  );
}

export function IncidentsPage() {
  const { t } = useLanguage();
  const p = t.platform;
  const f = useFormat();
  const productOptions = useProductOptions(p.noProduct);
  return (
    <RecordCards<Incident>
      url="/api/v1/platform/incidents/"
      createUrl="/api/v1/platform/incidents/"
      createLabel={p.addIncident}
      initial={{ severity: 'sev3', status: 'open' }}
      fields={[
        { name: 'title', label: p.title, required: true, max: 200 },
        {
          name: 'severity',
          label: p.severity,
          kind: 'select',
          options: ['sev1', 'sev2', 'sev3'].map((value) => ({ value, label: p.severities[value] })),
        },
        { name: 'status', label: p.status, kind: 'select', options: choices(p.incidentStatuses) },
        {
          name: 'product',
          label: p.product,
          kind: 'select',
          options: productOptions,
          numeric: true,
        },
        { name: 'summary', label: p.summary, kind: 'textarea' },
        { name: 'postmortem_url', label: p.postmortem, kind: 'url', max: 300 },
      ]}
      emptyText={p.emptyIncidents}
      render={(incident, reload) => ({
        title: incident.title,
        badge: (
          <StatusBadge tone={OPS_TONES[incident.severity]}>
            {p.severities[incident.severity]}
          </StatusBadge>
        ),
        body: (
          <>
            <div className="flex flex-wrap gap-(--w-space-2)">
              <Badge>{p.incidentStatuses[incident.status]}</Badge>
              {incident.product_name && <Badge>{incident.product_name}</Badge>}
            </div>
            {incident.summary && <Text variant="body-sm">{incident.summary}</Text>}
            <Text variant="caption" tone="secondary">
              {[
                p.started.replace('{date}', f.when(incident.started_at)),
                incident.resolved_at &&
                  p.resolvedAt.replace('{date}', f.when(incident.resolved_at)),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {incident.responsible_name && (
              <Text variant="caption" tone="secondary">
                {incident.responsible_name}
              </Text>
            )}
            {incident.root_cause && <Text variant="body-sm">{incident.root_cause}</Text>}
            {incident.postmortem_url && (
              <TextLink href={incident.postmortem_url} target="_blank" rel="noreferrer">
                {p.postmortem}
              </TextLink>
            )}
            <IncidentTimeline incident={incident} onChanged={reload} />
          </>
        ),
      })}
    />
  );
}

export function CredentialsPage() {
  const { t } = useLanguage();
  const p = t.platform;
  const f = useFormat();
  const productOptions = useProductOptions(p.noProduct);
  return (
    <RecordCards<CredentialRecord>
      url="/api/v1/platform/credentials/"
      createUrl="/api/v1/platform/credentials/"
      createLabel={p.addCredential}
      initial={{ rotate_every_days: '180' }}
      fields={[
        { name: 'name', label: p.name, required: true, max: 120 },
        { name: 'location', label: p.location, required: true, max: 130 },
        { name: 'scope', label: p.scope, max: 200 },
        {
          name: 'product',
          label: p.product,
          kind: 'select',
          options: productOptions,
          numeric: true,
        },
        { name: 'rotated_at', label: p.rotatedAt, kind: 'date' },
        { name: 'rotate_every_days', label: p.rotateEvery, kind: 'number', numeric: true },
      ]}
      emptyText={p.emptyCredentials}
      render={(credential) => ({
        title: credential.name,
        badge: credential.product_name ? <Badge>{credential.product_name}</Badge> : undefined,
        body: (
          <>
            <Text variant="body-sm">{credential.location}</Text>
            {credential.scope && (
              <Text variant="caption" tone="secondary">
                {credential.scope}
              </Text>
            )}
            <Text variant="caption" tone="secondary">
              {credential.rotation_due
                ? p.rotationDue.replace('{date}', f.day(credential.rotation_due))
                : p.noRotation}
            </Text>
          </>
        ),
      })}
    />
  );
}

/** Design systems and standards with their latest release; adoption lists who uses which version. */
export function DesignSystemsPage({
  kind,
  adoption = false,
}: {
  kind?: 'design' | 'standards';
  adoption?: boolean;
}) {
  const { t } = useLanguage();
  const p = t.platform;
  return (
    <RecordCards<DesignSystemRecord>
      url="/api/v1/platform/design-systems/"
      createUrl={adoption ? undefined : '/api/v1/platform/design-systems/'}
      createLabel={p.addDesignSystem}
      initial={{ kind: kind ?? 'design' }}
      filter={kind ? (system) => system.kind === kind : undefined}
      fields={[
        { name: 'name', label: p.name, required: true, max: 120 },
        { name: 'kind', label: p.kind, kind: 'select', options: choices(p.designKinds) },
        { name: 'package', label: p.package, required: true, max: 214 },
        { name: 'repository', label: p.repository, max: 140 },
        { name: 'docs_url', label: p.docs, kind: 'url', max: 300 },
      ]}
      emptyText={p.emptyDesign}
      render={(system) => ({
        title: system.name,
        badge: (
          <Badge>
            {system.latest_version
              ? p.latest.replace('{version}', system.latest_version)
              : p.noLatest}
          </Badge>
        ),
        body: (
          <>
            <Text variant="body-sm">{system.package}</Text>
            {system.docs_url && (
              <TextLink href={system.docs_url} target="_blank" rel="noreferrer">
                {p.docs}
              </TextLink>
            )}
            {adoption ? (
              <ul>
                {system.consumers.map((consumer) => (
                  <li key={consumer.repository}>
                    <Row label={consumer.repository} className="flex-wrap wrap-anywhere">
                      <div className="flex flex-wrap items-center gap-(--w-space-2)">
                        <Text variant="caption">{consumer.version}</Text>
                        <StatusBadge tone={consumer.behind ? 'warning' : 'success'}>
                          {consumer.behind ? p.behind : p.upToDate}
                        </StatusBadge>
                      </div>
                    </Row>
                  </li>
                ))}
              </ul>
            ) : (
              <Text variant="caption" tone="secondary">
                {p.consumers.replace('{count}', String(system.consumers.length))}
              </Text>
            )}
          </>
        ),
      })}
    />
  );
}

/** Engineering per repository: CI, open PRs, release and the standards and design versions used. */
export function EngineeringPage({ ciFirst = false }: { ciFirst?: boolean }) {
  const { t } = useLanguage();
  const p = t.platform;
  const h = t.hub;
  const { data, loading, failed } = useFetch<EngineeringRow[]>('/api/v1/platform/engineering/');
  if (loading) return <LoadingPage />;
  if (failed) return <Notice tone="danger">{t.work.loadError}</Notice>;
  const rank = { failure: 0, pending: 1, unknown: 2, success: 3 };
  const rows = [...(data ?? [])].sort((a, b) =>
    ciFirst ? rank[a.ci_status] - rank[b.ci_status] : a.repository.localeCompare(b.repository),
  );
  if (rows.length === 0) return <EmptyState title={p.emptyRepos} />;
  return (
    <div className="grid gap-(--w-space-4) lg:grid-cols-2">
      {rows.map((row) => (
        <Card key={row.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
          <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
            <TextLink href={row.url} target="_blank" rel="noreferrer">
              {row.repository}
            </TextLink>
            <StatusBadge tone={CI_TONES[row.ci_status]}>
              {`${p.ciOn.replace('{branch}', row.ci_branch || '-')}: ${h.ciStatus[row.ci_status]}`}
            </StatusBadge>
          </div>
          <div className="flex flex-wrap gap-(--w-space-2)">
            {row.product && <Badge>{row.product}</Badge>}
            <Badge>{p.prs.replace('{count}', String(row.open_prs))}</Badge>
            {row.latest_release && <Badge>{p.release.replace('{tag}', row.latest_release)}</Badge>}
          </div>
          {row.packages.length > 0 && (
            <ul>
              {row.packages.map((item) => (
                <li key={item.name}>
                  <Row label={item.name}>
                    <div className="flex flex-wrap items-center gap-(--w-space-2)">
                      <Text variant="caption">{item.version}</Text>
                      <StatusBadge tone={item.behind ? 'warning' : 'success'}>
                        {item.behind ? p.behind : p.upToDate}
                      </StatusBadge>
                    </div>
                  </Row>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}
    </div>
  );
}

export function SubscriptionsPage() {
  const { t } = useLanguage();
  const p = t.platform;
  const f = useFormat();
  const productOptions = useProductOptions(p.noProduct);
  return (
    <RecordCards<SubscriptionRecord>
      url="/api/v1/platform/subscriptions/"
      createUrl="/api/v1/platform/subscriptions/"
      createLabel={p.addSubscription}
      initial={{ period: 'monthly', currency: 'USD', category: 'infrastructure' }}
      fields={[
        { name: 'provider', label: p.provider, required: true, max: 120 },
        { name: 'service', label: p.service, required: true, max: 160 },
        { name: 'category', label: p.category, max: 40 },
        { name: 'amount', label: p.amount, kind: 'number', required: true },
        { name: 'currency', label: p.currency, required: true, max: 3 },
        { name: 'period', label: p.period, kind: 'select', options: choices(p.periods) },
        { name: 'renewal_date', label: p.renewal, kind: 'date' },
        {
          name: 'product',
          label: p.product,
          kind: 'select',
          options: productOptions,
          numeric: true,
        },
      ]}
      emptyText={p.emptySubscriptions}
      render={(item) => ({
        title: `${item.provider}: ${item.service}`,
        badge: <Badge>{`${item.amount} ${item.currency}`}</Badge>,
        body: (
          <>
            <div className="flex flex-wrap gap-(--w-space-2)">
              <Badge>{p.periods[item.period]}</Badge>
              <Badge>{item.category}</Badge>
              {item.product_name && <Badge>{item.product_name}</Badge>}
              {!item.active && <Badge>{t.common.paused}</Badge>}
            </div>
            {item.renewal_date && (
              <Text variant="caption" tone="secondary">
                {p.renewsOn.replace('{date}', f.day(item.renewal_date))}
              </Text>
            )}
          </>
        ),
      })}
    />
  );
}

function useCosts() {
  const [data, setData] = useState<CostSummary | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    apiRequest<CostSummary>('/api/v1/platform/costs/')
      .then(setData)
      .catch(() => setFailed(true));
  }, []);
  return { data, failed };
}

const join = (totals: Record<string, string>) =>
  Object.entries(totals)
    .map(([currency, amount]) => `${amount} ${currency}`)
    .join(' + ') || '0';

/** Monthly operating cost by currency, category and product, plus AI cost. */
export function CostSummaryPage() {
  const { t } = useLanguage();
  const p = t.platform;
  const { data, failed } = useCosts();
  if (failed) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (!data) return <LoadingPage />;
  return (
    <div className="grid gap-(--w-space-6)">
      <div className="grid gap-(--w-space-4) sm:grid-cols-2">
        <Card as="div">
          <Stat label={p.monthTotal} value={join(data.subscriptions_monthly)} note={data.month} />
        </Card>
        <Card as="div">
          <Stat label={p.aiCost} value={data.ai_cost_usd} note={data.month} />
        </Card>
      </div>
      <div className="grid gap-(--w-space-6) lg:grid-cols-2">
        {(
          [
            [p.byCategory, data.by_category],
            [p.byProduct, data.by_product],
          ] as const
        ).map(([title, groups]) => (
          <Card as="section" key={title} className="grid gap-(--w-space-3)">
            <Heading level={2} variant="heading-xs">
              {title}
            </Heading>
            <ul>
              {Object.entries(groups).map(([name, totals]) => (
                <li key={name}>
                  <Row label={name === 'null' || !name ? p.noProduct : name}>
                    <Text variant="body-sm">{join(totals)}</Text>
                  </Row>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AiCostPage() {
  const { t } = useLanguage();
  const p = t.platform;
  const { data, failed } = useCosts();
  if (failed) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (!data) return <LoadingPage />;
  if (data.ai_by_agent.length === 0) return <EmptyState title={p.emptyAiCost} />;
  return (
    <Card as="section">
      <ul>
        {data.ai_by_agent.map((row) => (
          <li key={row.agent}>
            <Row label={row.agent}>
              <Text variant="body-sm">
                {`${row.cost_usd} USD · ${p.runs.replace('{count}', String(row.runs))}`}
              </Text>
            </Row>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** The product detail "Operations" tab: where it runs, open alerts, repositories, incidents and costs. */
export function ProductPlatformPanel({ productId }: { productId: number }) {
  const { t } = useLanguage();
  const p = t.platform;
  const h = t.hub;
  const { data, loading, failed } = useFetch<ProductPlatform>(
    `/api/v1/products/${productId}/platform/`,
  );
  if (loading) return <LoadingPage />;
  if (failed || !data) return <Notice tone="danger">{t.work.loadError}</Notice>;
  const sections = [
    {
      title: t.shell.modules.infrastructure.label,
      items: (data.resources ?? []).map((item) => ({
        key: `r${item.id}`,
        label: item.name,
        value: (
          <StatusBadge tone={RESOURCE_TONES[item.status]}>{p.statuses[item.status]}</StatusBadge>
        ),
      })),
    },
    {
      title: t.shell.modules.infrastructure.tabs?.alerts?.label,
      items: (data.alerts ?? []).map((item) => ({
        key: `a${item.id}`,
        label: item.title,
        value: (
          <StatusBadge tone={OPS_TONES[item.severity]}>{p.severities[item.severity]}</StatusBadge>
        ),
      })),
    },
    {
      title: t.shell.modules.engineering.label,
      items: (data.repositories ?? []).map((repo) => ({
        key: `g${repo.id}`,
        label: repo.full_name,
        value: (
          <StatusBadge tone={CI_TONES[repo.ci_status]}>{h.ciStatus[repo.ci_status]}</StatusBadge>
        ),
      })),
    },
    {
      title: t.shell.modules.security.label,
      items: (data.security_alerts ?? []).map((alert) => ({
        key: `s${alert.id}`,
        label: alert.summary,
        value: (
          <StatusBadge tone={SEVERITY_TONES[alert.severity]}>
            {h.severities[alert.severity]}
          </StatusBadge>
        ),
      })),
    },
    {
      title: t.shell.modules.security.tabs?.incidents?.label,
      items: (data.incidents ?? []).map((incident) => ({
        key: `i${incident.id}`,
        label: incident.title,
        value: <Badge>{p.incidentStatuses[incident.status]}</Badge>,
      })),
    },
    {
      title: t.shell.modules.finance.label,
      items: (data.subscriptions ?? []).map((item) => ({
        key: `c${item.id}`,
        label: `${item.provider}: ${item.service}`,
        value: (
          <Text variant="body-sm">{`${item.amount} ${item.currency} ${p.periods[item.period]}`}</Text>
        ),
      })),
    },
  ];
  return (
    <div className="grid gap-(--w-space-4) lg:grid-cols-2">
      {sections.map((section) => (
        <Card as="section" key={section.title} className="grid content-start gap-(--w-space-3)">
          <Heading level={2} variant="heading-xs">
            {section.title}
          </Heading>
          {section.items.length === 0 ? (
            <Text variant="caption" tone="secondary">
              {t.common.empty}
            </Text>
          ) : (
            <ul>
              {section.items.map((item) => (
                <li key={item.key}>
                  <Row label={item.label} className="flex-wrap wrap-anywhere">
                    {item.value}
                  </Row>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}
    </div>
  );
}
