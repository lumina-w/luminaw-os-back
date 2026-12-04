import { localizeSeededText } from '../i18n/translations';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useEffect, useState } from 'react';
import {
  Badge,
  Card,
  Code,
  EmptyState,
  Heading,
  Notice,
  Row,
  SectionHeader,
  StatusBadge,
  Text,
} from '@lumina-w/w-ui';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { IntegrationsOverview } from '../types/api';

export function IntegrationsPage() {
  const { locale, t } = useLanguage();
  const [data, setData] = useState<IntegrationsOverview | null>(null);
  const [error, setError] = useState<'forbidden' | 'loadError' | null>(null);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<IntegrationsOverview>('/api/v1/integrations/', { signal: request.signal })
      .then((result) => {
        if (!request.signal.aborted) setData(result);
      })
      .catch((err) => {
        if (!request.signal.aborted) {
          setError(err instanceof ApiError && err.status === 403 ? 'forbidden' : 'loadError');
        }
      });
    return () => request.abort();
  }, []);

  const dates = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'long',
  });
  const healthLabels: Partial<Record<string, string>> = t.integrations.healthStates;
  const kindLabels: Partial<Record<string, string>> = t.integrations.runKinds;
  const statusLabels: Partial<Record<string, string>> = t.integrations.runStatuses;

  return (
    <div className="grid gap-(--w-space-6)">
      <Text tone="secondary">{t.integrations.subtitle}</Text>
      {error ? (
        <Notice tone="danger">{t.integrations[error]}</Notice>
      ) : !data ? (
        <LoadingPage />
      ) : (
        <>
          <section className="grid gap-(--w-space-4)">
            <SectionHeader title={t.integrations.sources} variant="heading-xs" />
            {data.sources.length === 0 ? (
              <EmptyState title={t.common.empty} level={3} />
            ) : (
              <div className="grid gap-(--w-space-4) sm:grid-cols-2">
                {data.sources.map((source) => (
                  <Card
                    key={source.id}
                    className="grid min-w-0 content-start gap-(--w-space-3) wrap-anywhere"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-(--w-space-2)">
                      <div className="grid gap-(--w-space-2)">
                        <Heading level={3} variant="heading-xs">
                          {source.name}
                        </Heading>
                        <div>
                          <Code>{source.slug}</Code>
                        </div>
                      </div>
                      <StatusBadge
                        tone={
                          source.health.state === 'healthy'
                            ? 'success'
                            : source.circuit_open
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {healthLabels[source.health.state] ?? source.health.state}
                      </StatusBadge>
                    </div>
                    <ul
                      className="flex flex-wrap gap-(--w-space-2)"
                      aria-label={t.integrations.capabilities}
                    >
                      {source.health.capabilities.map((capability) => (
                        <li key={localizeSeededText(capability, locale)}>
                          <Badge>{localizeSeededText(capability, locale)}</Badge>
                        </li>
                      ))}
                    </ul>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <Card as="section" className="grid min-w-0 gap-(--w-space-3)">
            <SectionHeader title={t.integrations.recentRuns} variant="heading-xs" />
            {data.runs.length === 0 ? (
              <EmptyState title={t.common.empty} level={3} />
            ) : (
              <ul>
                {data.runs.map((run) => (
                  <li key={run.id}>
                    <Row
                      className="flex-wrap wrap-anywhere"
                      label={<Code>{run.source_slug}</Code>}
                      actions={
                        <StatusBadge
                          tone={
                            run.status === 'succeeded'
                              ? 'success'
                              : run.status === 'failed'
                                ? 'danger'
                                : 'info'
                          }
                        >
                          {statusLabels[run.status] ?? run.status}
                        </StatusBadge>
                      }
                    >
                      <dl className="flex flex-wrap gap-x-(--w-space-6) gap-y-(--w-space-2)">
                        <div>
                          <dt>
                            <Text as="span" variant="caption" tone="secondary">
                              {t.integrations.kind}
                            </Text>
                          </dt>
                          <dd>
                            <Text as="span" variant="body-sm">
                              {kindLabels[run.kind] ?? run.kind}
                            </Text>
                          </dd>
                        </div>
                        <div>
                          <dt>
                            <Text as="span" variant="caption" tone="secondary">
                              {t.integrations.startedAt}
                            </Text>
                          </dt>
                          <dd>
                            <Text as="span" variant="body-sm">
                              <time dateTime={run.started_at}>
                                {dates.format(new Date(run.started_at))}
                              </time>
                            </Text>
                          </dd>
                        </div>
                      </dl>
                    </Row>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
