import { useState } from 'react';
import {
  Badge,
  Card,
  EmptyState,
  Field,
  Heading,
  Notice,
  ProgressBar,
  Row,
  Select,
  StatusBadge,
  Text,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { RecordCards } from '../components/platform/RecordCards';
import { Moves, choices, useDates } from '../components/platform/shared';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { apiMessage } from '../lib/work';
import type {
  ProductIntelligence,
  ProductPortfolioRow,
  ReleaseRecord,
  RoadmapItem,
} from '../types/api';
import { useFetch } from './HubPages';

function usePercent() {
  const { locale } = useLanguage();
  const format = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  return (value: number | null, none: string) => (value === null ? none : format.format(value));
}

function ProductPicker({
  rows,
  value,
  onChange,
}: {
  rows: ProductPortfolioRow[];
  value: string;
  onChange: (next: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <Field label={t.phase4.product.product}>
      {(control) => (
        <Select
          {...control}
          name="product-picker"
          options={rows.map((row) => ({ value: String(row.product), label: row.name }))}
          emptyText={t.common.noOptions}
          value={value}
          onValueChange={onChange}
        />
      )}
    </Field>
  );
}

/** One product: users, accounts, feature adoption, retention cohorts, versions and roadmap. */
export function ProductIntelligencePage() {
  const { t } = useLanguage();
  const p = t.phase4.product;
  const percent = usePercent();
  const dates = useDates();
  const portfolio = useFetch<ProductPortfolioRow[]>('/api/v1/product-intel/');
  const rows = Array.isArray(portfolio.data) ? portfolio.data : [];
  const [chosen, setChosen] = useState('');
  const selected = chosen || (rows[0] ? String(rows[0].product) : '');
  const intel = useFetch<ProductIntelligence>(
    selected ? `/api/v1/product-intel/${selected}/` : null,
  );

  if (portfolio.loading) return <LoadingPage />;
  if (portfolio.failed) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (rows.length === 0) return <EmptyState title={p.noProducts} />;
  const data = intel.data;
  const weekly = data
    ? data.trend.filter((_, index, all) => (all.length - 1 - index) % 7 === 0)
    : [];

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-end justify-end gap-(--w-space-4)">
        <ProductPicker rows={rows} value={selected} onChange={setChosen} />
      </div>
      {intel.loading || !data ? (
        <LoadingPage />
      ) : (
        <div className="grid gap-(--w-space-4) lg:grid-cols-2">
          <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
            <Heading level={2} variant="heading-xs">
              {p.users}
            </Heading>
            {data.users ? (
              <>
                <Row label={p.registered}>
                  <Text variant="body-sm">{String(data.users.registered)}</Text>
                </Row>
                <Row label={p.active30}>
                  <Text variant="body-sm">
                    {`${data.users.active_30d} (${percent(data.users.active_share, p.noData)})`}
                  </Text>
                </Row>
                <Row label={p.inactive30}>
                  <Text variant="body-sm">{String(data.users.inactive_30d)}</Text>
                </Row>
                <Row label={p.dauWauMau}>
                  <Text variant="body-sm">{`${data.users.dau} / ${data.users.wau} / ${data.users.mau}`}</Text>
                </Row>
                <Row label={p.stickiness}>
                  <Text variant="body-sm">{percent(data.users.stickiness, p.noData)}</Text>
                </Row>
                <Text variant="caption" tone="secondary">
                  {p.asOf.replace('{date}', dates.day(data.users.date))}
                </Text>
              </>
            ) : (
              <Text variant="body-sm" tone="secondary">
                {data.source ? p.noActivity : p.noSource}
              </Text>
            )}
          </Card>
          <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
            <Heading level={2} variant="heading-xs">
              {p.accounts}
            </Heading>
            {data.accounts ? (
              <>
                <Row label={p.accountsRow}>
                  <Text variant="body-sm">
                    {p.accountsValue
                      .replace('{total}', String(data.accounts.total))
                      .replace('{active}', String(data.accounts.active))
                      .replace('{inactive}', String(data.accounts.inactive))}
                  </Text>
                </Row>
                <Row label={p.canceled}>
                  <Text variant="body-sm">{String(data.accounts.canceled_subscriptions)}</Text>
                </Row>
                {Object.entries(data.accounts.by_plan).map(([plan, count]) => (
                  <Row key={plan || 'none'} label={plan || p.noPlan}>
                    <Text variant="body-sm">{String(count)}</Text>
                  </Row>
                ))}
                <Text variant="caption" tone="secondary">
                  {p.catalog
                    .replace('{plans}', String(data.plans ?? 0))
                    .replace('{features}', String(data.features ?? 0))}
                </Text>
              </>
            ) : (
              <Text variant="body-sm" tone="secondary">
                {p.noSource}
              </Text>
            )}
          </Card>
          <Card as="section" className="grid gap-(--w-space-3) wrap-anywhere">
            <Heading level={2} variant="heading-xs">
              {p.adoption}
            </Heading>
            {data.feature_adoption.length === 0 ? (
              <Text variant="body-sm" tone="secondary">
                {p.noData}
              </Text>
            ) : (
              data.feature_adoption.map((feature) => (
                <div key={feature.key} className="grid gap-(--w-space-1)">
                  <Row label={feature.key}>
                    <Text variant="body-sm">{percent(feature.adoption, p.noData)}</Text>
                  </Row>
                  {feature.adoption !== null && (
                    <ProgressBar value={feature.adoption * 100} label={feature.key} />
                  )}
                </div>
              ))
            )}
          </Card>
          <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
            <Heading level={2} variant="heading-xs">
              {p.retention}
            </Heading>
            <Text variant="caption" tone="secondary">
              {p.retentionHelp}
            </Text>
            {data.retention.map((cohort) => (
              <Row key={cohort.month} label={cohort.month.slice(0, 7)}>
                <Text variant="body-sm">
                  {cohort.accounts === 0
                    ? p.noSignups
                    : p.cohortRow
                        .replace('{retained}', String(cohort.retained))
                        .replace('{accounts}', String(cohort.accounts))
                        .replace('{rate}', percent(cohort.rate, p.noData))}
                </Text>
              </Row>
            ))}
          </Card>
          <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
            <Heading level={2} variant="heading-xs">
              {p.versions}
            </Heading>
            {Object.entries(data.versions.releases).map(([repo, release]) => (
              <Row key={repo} label={repo}>
                <Text variant="body-sm">{`${release.tag} · ${dates.day(release.at)}`}</Text>
              </Row>
            ))}
            {data.versions.environments.map((env) => (
              <Row
                key={`${env.repository}-${env.environment}`}
                label={`${env.repository} · ${env.environment}`}
              >
                <Text variant="body-sm">{`${env.ref} · ${env.status}`}</Text>
              </Row>
            ))}
            {Object.keys(data.versions.releases).length === 0 &&
              data.versions.environments.length === 0 && (
                <Text variant="body-sm" tone="secondary">
                  {p.noVersions}
                </Text>
              )}
          </Card>
          <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
            <Heading level={2} variant="heading-xs">
              {p.trend}
            </Heading>
            {weekly.length === 0 ? (
              <Text variant="body-sm" tone="secondary">
                {p.noData}
              </Text>
            ) : (
              weekly.map((day) => (
                <Row key={day.date} label={dates.day(day.date)}>
                  <Text variant="caption">
                    {p.trendRow
                      .replace('{mau}', String(day.mau))
                      .replace('{dau}', String(day.dau))
                      .replace('{new}', String(day.new))}
                  </Text>
                </Row>
              ))
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

const ROADMAP_TONES: Record<RoadmapItem['status'], StatusTone> = {
  idea: 'neutral',
  planned: 'info',
  in_progress: 'warning',
  released: 'success',
  dropped: 'neutral',
};

function StatusPicker({ item, onDone }: { item: RoadmapItem; onDone: () => void }) {
  const { t } = useLanguage();
  const p = t.phase4.product;
  const [error, setError] = useState<string | null>(null);
  const options = (['idea', 'planned', 'in_progress', 'dropped'] as const).map((value) => ({
    value,
    label: p.roadmapStatus[value],
  }));
  async function change(next: string) {
    setError(null);
    try {
      await apiRequest(`/api/v1/roadmap/${item.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      onDone();
    } catch (err) {
      setError(apiMessage(err, t.work.actionError));
    }
  }
  return (
    <div className="grid gap-(--w-space-2)">
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label={p.status}>
        {(control) => (
          <Select
            {...control}
            name={`status-${item.id}`}
            options={options}
            emptyText={t.common.noOptions}
            value={item.status}
            onValueChange={(next) => void change(next)}
          />
        )}
      </Field>
    </div>
  );
}

/** Product roadmaps: now, next and later, released through the release that shipped each item. */
export function RoadmapPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const p = t.phase4.product;
  const owner = auth.user?.role === 'owner';
  const portfolio = useFetch<ProductPortfolioRow[]>('/api/v1/product-intel/');
  const releases = useFetch<ReleaseRecord[]>('/api/v1/engineering/releases/');
  const products = (Array.isArray(portfolio.data) ? portfolio.data : []).map((row) => ({
    value: String(row.product),
    label: row.name,
  }));
  const releaseOptions = [
    { value: '', label: p.noRelease },
    ...(Array.isArray(releases.data) ? releases.data : []).map((release) => ({
      value: String(release.id),
      label: `${release.repository_name} ${release.tag}`,
    })),
  ];
  return (
    <RecordCards<RoadmapItem>
      url="/api/v1/roadmap/"
      createUrl="/api/v1/roadmap/"
      createLabel={p.addItem}
      initial={{ horizon: 'next', status: 'planned' }}
      fields={[
        {
          name: 'product',
          label: p.product,
          kind: 'select',
          required: true,
          numeric: true,
          options: products,
        },
        { name: 'title', label: p.title, required: true, max: 200 },
        { name: 'description', label: p.description, kind: 'textarea' },
        { name: 'horizon', label: p.horizon, kind: 'select', options: choices(p.horizons) },
        {
          name: 'status',
          label: p.status,
          kind: 'select',
          options: (['idea', 'planned', 'in_progress'] as const).map((value) => ({
            value,
            label: p.roadmapStatus[value],
          })),
        },
        { name: 'target_quarter', label: p.quarter, max: 7, helper: p.quarterHelp },
        { name: 'feature_key', label: p.featureKey, max: 80 },
      ]}
      emptyText={p.noItems}
      render={(item, reload) => ({
        title: item.title,
        badge: (
          <StatusBadge tone={ROADMAP_TONES[item.status]}>
            {p.roadmapStatus[item.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <div className="flex flex-wrap gap-(--w-space-2)">
              <Badge>{item.product_name}</Badge>
              <Badge>{p.horizons[item.horizon]}</Badge>
              {item.target_quarter && <Badge>{item.target_quarter}</Badge>}
              {item.feature_key && <Badge>{item.feature_key}</Badge>}
              {item.release_tag && <Badge>{item.release_tag}</Badge>}
            </div>
            {item.description && <Text variant="body-sm">{item.description}</Text>}
            {owner && item.status !== 'released' && (
              <>
                <StatusPicker item={item} onDone={reload} />
                <Moves
                  onDone={reload}
                  moves={[
                    {
                      key: 'release',
                      label: p.markReleased,
                      url: `/api/v1/roadmap/${item.id}/release/`,
                      primary: true,
                      fields: [
                        {
                          name: 'release',
                          label: p.release,
                          kind: 'select',
                          numeric: true,
                          options: releaseOptions,
                        },
                      ],
                    },
                  ]}
                />
              </>
            )}
          </>
        ),
      })}
    />
  );
}
