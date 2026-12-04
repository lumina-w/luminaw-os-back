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
import { LoadingPage } from '../components/layout/LoadingPage';
import { RecordCards } from '../components/platform/RecordCards';
import {
  AgentButton,
  Moves,
  SEVERITY,
  choices,
  useDates,
  useProductChoices,
} from '../components/platform/shared';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import type {
  BrandAsset,
  DesignCatalogRow,
  DesignReview,
  DesignSystemRecord,
  TokenChange,
} from '../types/api';
import { useFetch } from './HubPages';

/** Per design system: latest version, recent releases, token changes and the repositories that consume it. */
export function DesignCatalogPage() {
  const { t } = useLanguage();
  const d = t.phase3.design;
  const dates = useDates();
  const { data, loading, failed } = useFetch<DesignCatalogRow[]>('/api/v1/design/catalog/');
  if (loading) return <LoadingPage />;
  if (failed || !Array.isArray(data)) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (data.length === 0) return <EmptyState title={d.noSystems} />;
  return (
    <div className="grid gap-(--w-space-4) lg:grid-cols-2">
      {data.map((system) => (
        <Card key={system.id} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
          <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
            <Heading level={2} variant="heading-xs">
              {system.docs_url ? (
                <TextLink href={system.docs_url} target="_blank" rel="noreferrer">
                  {system.name}
                </TextLink>
              ) : (
                system.name
              )}
            </Heading>
            <Badge>{system.latest_version || d.noVersion}</Badge>
          </div>
          <Text variant="caption" tone="secondary">
            {system.package}
          </Text>
          <Row label={d.tokenChanges}>
            <Text variant="body-sm">
              {d.tokenRow
                .replace('{total}', String(system.token_changes))
                .replace('{breaking}', String(system.breaking_changes))}
            </Text>
          </Row>
          <Heading level={3} variant="heading-xs">
            {d.releases}
          </Heading>
          {system.releases.length === 0 ? (
            <Text variant="body-sm" tone="secondary">
              {d.noReleases}
            </Text>
          ) : (
            system.releases.map((release) => (
              <Row key={release.id} label={release.version}>
                <Text variant="caption" tone="secondary">
                  {dates.day(release.released_at)}
                </Text>
              </Row>
            ))
          )}
          <Heading level={3} variant="heading-xs">
            {d.consumers}
          </Heading>
          {system.consumers.length === 0 ? (
            <Text variant="body-sm" tone="secondary">
              {d.noConsumers}
            </Text>
          ) : (
            system.consumers.map((consumer) => (
              <Row key={consumer.repository} label={consumer.repository}>
                <div className="flex flex-wrap items-center gap-(--w-space-2)">
                  <Text variant="body-sm">{consumer.version}</Text>
                  <StatusBadge tone={consumer.behind ? 'warning' : 'success'}>
                    {consumer.behind ? d.behind : d.current}
                  </StatusBadge>
                </div>
              </Row>
            ))
          )}
        </Card>
      ))}
    </div>
  );
}

export function TokenChangesPage() {
  const { t } = useLanguage();
  const d = t.phase3.design;
  const dates = useDates();
  const systems = useFetch<DesignSystemRecord[]>('/api/v1/platform/design-systems/');
  return (
    <RecordCards<TokenChange>
      url="/api/v1/design/token-changes/"
      createUrl="/api/v1/design/token-changes/"
      createLabel={d.addToken}
      initial={{ kind: 'changed', breaking: 'false' }}
      fields={[
        {
          name: 'design_system',
          label: d.system,
          kind: 'select',
          required: true,
          numeric: true,
          options: (Array.isArray(systems.data) ? systems.data : []).map((item) => ({
            value: String(item.id),
            label: item.name,
          })),
        },
        { name: 'token', label: d.token, required: true, max: 120, helper: d.tokenHelp },
        { name: 'kind', label: d.changeKind, kind: 'select', options: choices(d.changeKinds) },
        { name: 'before', label: d.before, max: 200 },
        { name: 'after', label: d.after, max: 200 },
        { name: 'breaking', label: d.breaking, kind: 'select', options: choices(d.yesNo) },
        { name: 'note', label: d.note, max: 300 },
      ]}
      emptyText={d.noTokens}
      render={(change) => ({
        title: change.token,
        badge: change.breaking ? (
          <StatusBadge tone="warning">{d.breakingBadge}</StatusBadge>
        ) : (
          <Badge>{d.changeKinds[change.kind]}</Badge>
        ),
        body: (
          <>
            <Text variant="body-sm">
              {[
                change.before && `${d.before}: ${change.before}`,
                change.after && `${d.after}: ${change.after}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <Text variant="caption" tone="secondary">
              {[change.design_system_name, change.release_version, dates.day(change.created_at)]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {change.note && <Text variant="body-sm">{change.note}</Text>}
          </>
        ),
      })}
    />
  );
}

const REVIEW_TONES: Record<DesignReview['status'], StatusTone> = {
  requested: 'neutral',
  draft: 'info',
  approved: 'success',
};

/** UI and accessibility reviews and feature requirements, drafted by the design agent and approved by the owner. */
export function DesignReviewsPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const d = t.phase3.design;
  const owner = auth.user?.role === 'owner';
  const products = useProductChoices(d.noProduct);
  return (
    <RecordCards<DesignReview>
      url="/api/v1/design/reviews/"
      createUrl="/api/v1/design/reviews/"
      createLabel={d.addReview}
      initial={{ kind: 'ui' }}
      fields={[
        { name: 'kind', label: d.reviewKind, kind: 'select', options: choices(d.reviewKinds) },
        { name: 'title', label: d.title, required: true, max: 200 },
        {
          name: 'request',
          label: d.request,
          kind: 'textarea',
          required: true,
          helper: d.requestHelp,
        },
        { name: 'url', label: d.url, kind: 'url', max: 300 },
        { name: 'product', label: d.product, kind: 'select', options: products, numeric: true },
      ]}
      emptyText={d.noReviews}
      render={(review, reload) => ({
        title: review.title,
        badge: (
          <StatusBadge tone={REVIEW_TONES[review.status]}>
            {d.reviewStatus[review.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <div className="flex flex-wrap gap-(--w-space-2)">
              <Badge>{d.reviewKinds[review.kind]}</Badge>
              {review.product_name && <Badge>{review.product_name}</Badge>}
              {review.written_by_agent && <Badge>{d.byAgent}</Badge>}
            </div>
            <Text variant="body-sm">{review.request}</Text>
            {review.summary && <Text variant="body-sm">{review.summary}</Text>}
            {review.findings.map((finding, index) => (
              <div key={`f-${index}`} className="grid gap-(--w-space-1)">
                <div className="flex flex-wrap items-center gap-(--w-space-2)">
                  <StatusBadge tone={SEVERITY[finding.severity] ?? 'neutral'}>
                    {d.severities[finding.severity] ?? finding.severity}
                  </StatusBadge>
                  <Text variant="label-md">{finding.title}</Text>
                </div>
                <Text variant="body-sm">{finding.detail}</Text>
                {finding.guideline && (
                  <Text variant="caption" tone="secondary">
                    {finding.guideline}
                  </Text>
                )}
              </div>
            ))}
            {review.requirements.map((requirement, index) => (
              <div key={`r-${index}`} className="grid gap-(--w-space-1)">
                <Text variant="label-md">{requirement.title}</Text>
                <Text variant="body-sm">{requirement.detail}</Text>
                {requirement.acceptance_criteria.map((criterion) => (
                  <Text key={criterion} variant="caption" tone="secondary">
                    {`✓ ${criterion}`}
                  </Text>
                ))}
              </div>
            ))}
            {owner && review.status !== 'approved' && (
              <AgentButton
                url={`/api/v1/design/reviews/${review.id}/draft/`}
                label={review.status === 'requested' ? d.askAgent : d.askAgainAgent}
                onDone={reload}
              />
            )}
            {owner && review.status === 'draft' && (
              <Moves
                onDone={reload}
                moves={[
                  {
                    key: 'approve',
                    label: d.approve,
                    url: `/api/v1/design/reviews/${review.id}/approve/`,
                    primary: true,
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

export function BrandAssetsPage() {
  const { t } = useLanguage();
  const d = t.phase3.design;
  const products = useProductChoices(d.company);
  return (
    <RecordCards<BrandAsset>
      url="/api/v1/design/assets/"
      createUrl="/api/v1/design/assets/"
      createLabel={d.addAsset}
      initial={{ kind: 'logo' }}
      fields={[
        { name: 'name', label: d.title, required: true, max: 160 },
        { name: 'kind', label: d.assetKind, kind: 'select', options: choices(d.assetKinds) },
        { name: 'url', label: d.url, kind: 'url', required: true, max: 300 },
        { name: 'version', label: d.version, max: 40 },
        { name: 'product', label: d.product, kind: 'select', options: products, numeric: true },
        { name: 'notes', label: d.note, kind: 'textarea' },
      ]}
      emptyText={d.noAssets}
      render={(asset) => ({
        title: (
          <TextLink href={asset.url} target="_blank" rel="noreferrer">
            {asset.name}
          </TextLink>
        ),
        badge: <Badge>{d.assetKinds[asset.kind]}</Badge>,
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {[asset.product_name ?? d.company, asset.version].filter(Boolean).join(' · ')}
            </Text>
            {asset.notes && <Text variant="body-sm">{asset.notes}</Text>}
          </>
        ),
      })}
    />
  );
}
