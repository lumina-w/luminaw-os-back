import {
  Badge,
  Card,
  EmptyState,
  Heading,
  Notice,
  Row,
  Stat,
  StatusBadge,
  Text,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '@/components/layout/LoadingPage';
import { RecordCards } from '@/components/platform/RecordCards';
import { Moves, choices, useDates, useProductChoices } from '@/components/platform/shared';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import type {
  ExecutiveDashboard,
  ExecutiveDecision,
  KPIRecord,
  KPIRow,
  MetricDefinition,
} from '@/types/api';
import { useFetch } from '@/pages/HubPages';

const KPI_TONES: Record<KPIRow['status'], StatusTone> = {
  on_track: 'success',
  off_track: 'danger',
  no_target: 'neutral',
  unknown: 'neutral',
};

function useValue() {
  const { locale, t } = useLanguage();
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return (value: string | null, unit: KPIRow['unit']) => {
    if (value === null) return t.phase4.executive.unknown;
    const shown = number.format(Number(value));
    if (unit === 'percent') return `${shown}%`;
    if (unit === 'cop') return `${shown} COP`;
    if (unit === 'usd') return `${shown} USD`;
    return shown;
  };
}

/** KPIs against their targets, money, product health, open alerts and pending decisions. */
export function ExecutiveDashboardPage() {
  const { t } = useLanguage();
  const e = t.phase4.executive;
  const value = useValue();
  const { data, loading, failed } = useFetch<ExecutiveDashboard>('/api/v1/executive/dashboard/');
  if (loading) return <LoadingPage />;
  if (failed || !data || !data.kpis) return <Notice tone="danger">{t.work.loadError}</Notice>;
  return (
    <div className="grid gap-(--w-space-6)">
      <div className="grid gap-(--w-space-4) sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={e.income} value={value(data.finance.income_cop, 'cop')} />
        <Stat label={e.costs} value={value(data.finance.costs_cop, 'cop')} />
        <Stat label={e.net} value={value(data.finance.net_cop, 'cop')} />
        <Stat label={e.overdue} value={value(data.finance.overdue_cop, 'cop')} />
        <Stat label={e.toDecide} value={String(data.decisions.to_decide)} />
        <Stat label={e.toReview} value={String(data.decisions.to_review)} />
        <Stat label={e.approvals} value={String(data.decisions.approvals)} />
        <Stat label={e.plans} value={String(data.decisions.plans)} />
      </div>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {e.kpis}
        </Heading>
        {data.kpis.length === 0 ? (
          <EmptyState title={e.noKpis} />
        ) : (
          <div className="grid gap-(--w-space-4) lg:grid-cols-2">
            {data.kpis.map((kpi) => (
              <Card key={kpi.id} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
                <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                  <Heading level={3} variant="heading-xs">
                    {kpi.name}
                  </Heading>
                  <StatusBadge tone={KPI_TONES[kpi.status]}>{e.kpiStatus[kpi.status]}</StatusBadge>
                </div>
                {kpi.product && <Badge>{kpi.product}</Badge>}
                <Row label={e.value}>
                  <Text variant="label-md">{value(kpi.value, kpi.unit)}</Text>
                </Row>
                {kpi.target !== null && (
                  <Row label={kpi.direction === 'higher' ? e.targetAtLeast : e.targetAtMost}>
                    <Text variant="body-sm">{value(kpi.target, kpi.unit)}</Text>
                  </Row>
                )}
                {kpi.history.length > 1 && (
                  <Text variant="caption" tone="secondary">
                    {kpi.history
                      .map(
                        (point) => `${point.period.slice(0, 7)}: ${value(point.value, kpi.unit)}`,
                      )
                      .join(' · ')}
                  </Text>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {e.products}
        </Heading>
        <div className="grid gap-(--w-space-4) lg:grid-cols-2">
          {data.products.map((product) => {
            const margin = data.profitability.find((row) => row.product === product.name);
            return (
              <Card
                key={product.product}
                as="section"
                className="grid gap-(--w-space-2) wrap-anywhere"
              >
                <Heading level={3} variant="heading-xs">
                  {product.name}
                </Heading>
                <Row label={e.uptime}>
                  <Text variant="body-sm">
                    {product.uptime_month === null ? e.unknown : `${product.uptime_month}%`}
                  </Text>
                </Row>
                <Row label={e.activeUsers}>
                  <Text variant="body-sm">
                    {product.active_users_30d === null
                      ? e.unknown
                      : String(product.active_users_30d)}
                  </Text>
                </Row>
                <Row label={e.vulnerabilities}>
                  <Text variant="body-sm">{String(product.open_vulnerabilities)}</Text>
                </Row>
                <Row label={e.failingCi}>
                  <Text variant="body-sm">{`${product.failing_ci} / ${product.repositories}`}</Text>
                </Row>
                <Row label={e.incidents}>
                  <Text variant="body-sm">{String(product.open_incidents)}</Text>
                </Row>
                {margin && (
                  <Row label={e.margin}>
                    <Text variant="body-sm">{value(margin.margin_cop, 'cop')}</Text>
                  </Row>
                )}
              </Card>
            );
          })}
        </div>
      </section>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {e.alerts}
        </Heading>
        {Object.keys(data.alerts).length === 0 ? (
          <Text variant="body-sm" tone="secondary">
            {e.noAlerts}
          </Text>
        ) : (
          <Card className="grid gap-(--w-space-2)">
            {Object.entries(data.alerts).map(([kind, severities]) => (
              <Row key={kind} label={e.alertKinds[kind as keyof typeof e.alertKinds] ?? kind}>
                <Text variant="body-sm">
                  {Object.entries(severities)
                    .map(
                      ([severity, count]) =>
                        `${count} ${e.severities[severity as keyof typeof e.severities] ?? severity}`,
                    )
                    .join(', ')}
                </Text>
              </Row>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}

export function KPIsPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const e = t.phase4.executive;
  const owner = auth.user?.role === 'owner';
  const products = useProductChoices(e.company);
  const registry = useFetch<MetricDefinition[]>('/api/v1/executive/metrics/');
  const metrics = Array.isArray(registry.data) ? registry.data : [];
  return (
    <RecordCards<KPIRecord>
      url="/api/v1/executive/kpis/"
      createUrl="/api/v1/executive/kpis/"
      createLabel={e.addKpi}
      initial={{ direction: 'higher', unit: 'count' }}
      fields={[
        { name: 'key', label: e.key, required: true, max: 60, helper: e.keyHelp },
        { name: 'name', label: e.name, required: true, max: 120 },
        {
          name: 'metric',
          label: e.metric,
          kind: 'select',
          options: [
            { value: '', label: e.manual },
            ...metrics.map((metric) => ({ value: metric.key, label: metric.label })),
          ],
          helper: e.metricHelp,
        },
        { name: 'product', label: e.product, kind: 'select', options: products, numeric: true },
        { name: 'unit', label: e.unit, kind: 'select', options: choices(e.units) },
        { name: 'direction', label: e.direction, kind: 'select', options: choices(e.directions) },
        { name: 'target', label: e.target, kind: 'number' },
        { name: 'description', label: e.description, kind: 'textarea' },
      ]}
      emptyText={e.noKpis}
      render={(kpi, reload) => ({
        title: kpi.name,
        badge: <Badge>{kpi.metric ? e.computed : e.manual}</Badge>,
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {[
                kpi.key,
                kpi.product_name ?? e.company,
                e.units[kpi.unit],
                e.directions[kpi.direction],
                kpi.target && `${e.target}: ${kpi.target}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {kpi.description && <Text variant="body-sm">{kpi.description}</Text>}
            {owner && !kpi.metric && (
              <Moves
                onDone={reload}
                moves={[
                  {
                    key: 'value',
                    label: e.enterValue,
                    url: `/api/v1/executive/kpis/${kpi.id}/values/`,
                    icon: 'plus',
                    fields: [
                      {
                        name: 'period',
                        label: e.period,
                        required: true,
                        max: 7,
                        helper: e.periodHelp,
                      },
                      { name: 'value', label: e.value, kind: 'number', required: true },
                      { name: 'note', label: e.note, max: 300 },
                    ],
                  },
                ]}
              />
            )}
          </>
        ),
      })}
    />
  );
}

const DECISION_TONES: Record<ExecutiveDecision['status'], StatusTone> = {
  proposed: 'warning',
  decided: 'success',
  reversed: 'neutral',
};

export function DecisionsPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const e = t.phase4.executive;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const products = useProductChoices(e.company);
  return (
    <RecordCards<ExecutiveDecision>
      url="/api/v1/executive/decisions/"
      createUrl="/api/v1/executive/decisions/"
      createLabel={e.addDecision}
      fields={[
        { name: 'title', label: e.decisionTitle, required: true, max: 200 },
        { name: 'context', label: e.context, kind: 'textarea', required: true },
        { name: 'product', label: e.product, kind: 'select', options: products, numeric: true },
        { name: 'review_on', label: e.reviewOn, kind: 'date' },
      ]}
      emptyText={e.noDecisions}
      render={(decision, reload) => ({
        title: decision.title,
        badge: (
          <StatusBadge tone={DECISION_TONES[decision.status]}>
            {e.decisionStatus[decision.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <Text variant="body-sm">{decision.context}</Text>
            {decision.decision && (
              <Row label={e.decided}>
                <Text variant="body-sm" className="whitespace-pre-wrap">
                  {decision.decision}
                </Text>
              </Row>
            )}
            <Text variant="caption" tone="secondary">
              {[
                decision.product_name,
                decision.decided_by_name &&
                  decision.decided_at &&
                  e.decidedBy
                    .replace('{name}', decision.decided_by_name)
                    .replace('{date}', dates.day(decision.decided_at)),
                decision.review_on && e.review.replace('{date}', dates.day(decision.review_on)),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {owner && decision.status !== 'reversed' && (
              <Moves
                onDone={reload}
                moves={
                  decision.status === 'proposed'
                    ? [
                        {
                          key: 'decide',
                          label: e.decide,
                          url: `/api/v1/executive/decisions/${decision.id}/decide/`,
                          primary: true,
                          fields: [
                            { name: 'text', label: e.decided, kind: 'textarea', required: true },
                          ],
                        },
                      ]
                    : [
                        {
                          key: 'reverse',
                          label: e.reverse,
                          url: `/api/v1/executive/decisions/${decision.id}/reverse/`,
                          icon: 'x',
                          fields: [
                            { name: 'text', label: e.why, kind: 'textarea', required: true },
                          ],
                        },
                      ]
                }
              />
            )}
          </>
        ),
      })}
    />
  );
}
