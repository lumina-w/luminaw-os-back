import {
  Badge,
  Card,
  EmptyState,
  Heading,
  Notice,
  ProgressBar,
  Row,
  StatusBadge,
  Text,
} from '@lumina-w/w-ui';
import { LoadingPage } from '@/components/layout/LoadingPage';
import { useDates } from '@/components/platform/shared';
import { useLanguage } from '@/contexts/LanguageContext';
import type { IntegrationCatalogRow } from '@/types/api';
import { useFetch } from '@/pages/HubPages';

/** Every integration with its scopes, health, rate and consumption limits, and its credential's rotation. */
export function IntegrationLimitsPage() {
  const { t } = useLanguage();
  const g = t.phase3.governance;
  const dates = useDates();
  const { data, loading, failed } = useFetch<IntegrationCatalogRow[]>('/api/v1/hub/catalog/');
  if (loading) return <LoadingPage />;
  if (failed || !Array.isArray(data)) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (data.length === 0) return <EmptyState title={g.noIntegrations} />;
  return (
    <div className="grid gap-(--w-space-4) lg:grid-cols-2">
      {data.map((row) => {
        const share = row.consumption.share;
        return (
          <Card key={row.id} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
            <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
              <Heading level={2} variant="heading-xs">
                {row.name}
              </Heading>
              {!row.enabled && <Badge>{g.disabled}</Badge>}
            </div>
            <Row label={g.scopes}>
              <Text variant="body-sm">{row.scopes.length ? row.scopes.join(', ') : g.none}</Text>
            </Row>
            <Row label={g.health}>
              <Text variant="body-sm">
                {[row.health, row.health_detail].filter(Boolean).join(' · ')}
              </Text>
            </Row>
            {row.rate_limit_remaining !== null && (
              <Row label={g.rateLimit}>
                <Text variant="body-sm">{String(row.rate_limit_remaining)}</Text>
              </Row>
            )}
            <Row label={g.consumption}>
              <Text variant="body-sm">
                {row.consumption.limit === null
                  ? g.noLimit
                  : g.consumptionRow
                      .replace('{used}', row.consumption.used)
                      .replace('{limit}', row.consumption.limit)
                      .replace('{unit}', row.consumption.unit)}
              </Text>
            </Row>
            {share !== null && (
              <ProgressBar value={Math.min(share * 100, 100)} label={g.consumption} />
            )}
            <Row label={g.credential}>
              {row.credential ? (
                <div className="flex flex-wrap items-center gap-(--w-space-2)">
                  <Text variant="body-sm">{row.credential.name}</Text>
                  {row.credential.rotation_due && (
                    <StatusBadge tone={row.credential.overdue ? 'danger' : 'success'}>
                      {(row.credential.overdue ? g.rotationOverdue : g.rotateBy).replace(
                        '{date}',
                        dates.day(row.credential.rotation_due),
                      )}
                    </StatusBadge>
                  )}
                </div>
              ) : (
                <Text variant="body-sm" tone="secondary">
                  {row.credential_ref || g.none}
                </Text>
              )}
            </Row>
          </Card>
        );
      })}
    </div>
  );
}
