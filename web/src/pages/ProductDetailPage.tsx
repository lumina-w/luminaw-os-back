import { AttentionPanel } from '../components/attention/AttentionPanel';
import { localizeSeededText } from '../i18n/translations';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  Code,
  EmptyState,
  Heading,
  Notice,
  Row,
  Stat,
  StatusBadge,
  Text,
  TextLink,
  type TabItem,
} from '@lumina-w/w-ui';
import { DeleteRecordDialog } from '../components/records/DeleteRecordDialog';
import { EditLinkDialog } from '../components/records/EditLinkDialog';
import { ResponsiveTabs } from '../components/layout/ResponsiveTabs';
import { producerTabs } from '../components/products/producerTabs';
import { TechnicalProfilePanel } from '../components/products/TechnicalProfilePanel';
import { useAuth } from '../contexts/AuthContext';
import { ProductPlatformPanel } from './PlatformPages';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import { writeAccess } from '../lib/approvals';
import type { ExternalLink, Product, ProductDetail, ProductProfile } from '../types/api';

type ProductResult =
  { id: string; product: ProductDetail } | { id: string; error: 'detailError' | 'notFound' };

export function ProductDetailPage() {
  const { slug: id } = useParams();
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const { canEdit: canEditLinks } = writeAccess(auth.user, 'technical');
  const [sentForApproval, setSentForApproval] = useState(false);
  const [result, setResult] = useState<ProductResult | null>(null);
  const [editingLink, setEditingLink] = useState<ExternalLink | null>(null);
  const [deletingLink, setDeletingLink] = useState<ExternalLink | null>(null);

  function updateLinks(change: (links: ExternalLink[]) => ExternalLink[]) {
    setResult((previous) =>
      previous && 'product' in previous
        ? {
            ...previous,
            product: {
              ...previous.product,
              external_links: change(previous.product.external_links),
            },
          }
        : previous,
    );
  }

  useEffect(() => {
    if (!id) return;
    let request: AbortController | undefined;
    function refresh() {
      request?.abort();
      const currentRequest = new AbortController();
      request = currentRequest;
      apiRequest<Product[]>('/api/v1/products/', { signal: currentRequest.signal })
        .then((products) => {
          const product = products.find((item) => item.slug === id);
          if (!product) throw new ApiError('Not found', 404);
          return apiRequest(`/api/v1/products/${product.id}/refresh/`, {
            method: 'POST',
            signal: currentRequest.signal,
          })
            .catch(() => undefined)
            .then(() =>
              apiRequest<ProductDetail>(`/api/v1/products/${product.id}/`, {
                signal: currentRequest.signal,
              }),
            );
        })
        .then((product) => {
          if (!currentRequest.signal.aborted) setResult({ id: id!, product });
        })
        .catch((error) => {
          if (!currentRequest.signal.aborted) {
            const notFound = error instanceof ApiError && error.status === 404;
            setResult((previous) =>
              !notFound && previous !== null && previous.id === id && 'product' in previous
                ? previous
                : { id: id!, error: notFound ? 'notFound' : 'detailError' },
            );
          }
        });
    }
    function onVisibilityChange() {
      if (document.visibilityState === 'visible') refresh();
    }
    refresh();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      request?.abort();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [id]);

  const current = result?.id === id ? result : null;
  if (id && !current) {
    return <LoadingPage />;
  }
  if (!current || 'error' in current) {
    return (
      <div className="grid justify-items-start gap-(--w-space-4)">
        <Notice tone="danger">{t.products[current?.error ?? 'notFound']}</Notice>
      </div>
    );
  }
  const { product } = current;
  const { snapshot } = product;
  const profile: ProductProfile | null = snapshot?.profile ?? null;
  const p = t.products.profile;
  const numbers = new Intl.NumberFormat(locale);
  const healthLabels: Partial<Record<string, string>> = t.integrations.healthStates;
  const overviewFields = [
    {
      label: t.products.commercialStatus,
      value: t.products.commercialStatuses[product.commercial_status],
    },
    { label: t.products.publicUrl, value: product.public_url },
    { label: t.products.docsUrl, value: product.docs_url },
  ];
  const publicContent = [
    {
      language: 'es',
      label: t.products.spanish,
      tagline: product.public_tagline_es,
      description: product.public_description_es,
    },
    {
      language: 'en',
      label: t.products.english,
      tagline: product.public_tagline_en,
      description: product.public_description_en,
    },
  ];

  const tabs: TabItem[] = [
    {
      value: 'overview',
      label: t.products.tabs.overview,
      icon: 'squares-four',
      content: (
        <Card className="grid gap-(--w-space-4) wrap-anywhere">
          <Text>{localizeSeededText(product.description, locale)}</Text>
          <dl className="grid gap-(--w-space-4) sm:grid-cols-3">
            {overviewFields.map(({ label, value }) => (
              <div key={label}>
                <dt>
                  <Text as="span" variant="caption" tone="secondary">
                    {label}
                  </Text>
                </dt>
                <dd>
                  <Text as="span" variant="body-sm">
                    {value || t.common.empty}
                  </Text>
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      ),
    },
    {
      value: 'metrics',
      label: t.products.tabs.metrics,
      icon: 'chart-line-up',
      content: (
        <Card className="grid gap-(--w-space-4)">
          {snapshot ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2) wrap-anywhere">
                <Code>{snapshot.source}</Code>
                <StatusBadge tone={snapshot.health.state === 'healthy' ? 'success' : 'warning'}>
                  {healthLabels[snapshot.health.state] ?? snapshot.health.state}
                </StatusBadge>
              </div>
              {snapshot.accounts && (
                <div className="grid gap-(--w-space-4) sm:grid-cols-2">
                  <Stat
                    label={t.products.accountsTotal}
                    value={numbers.format(snapshot.accounts.total)}
                  />
                  <Stat
                    label={t.products.accountsActive}
                    value={numbers.format(snapshot.accounts.active)}
                  />
                </div>
              )}
            </>
          ) : (
            <EmptyState title={t.products.noSnapshot} />
          )}
        </Card>
      ),
    },
    {
      value: 'profile',
      label: t.products.tabs.profile,
      icon: 'briefcase',
      content: (
        <Card className="grid gap-(--w-space-5) wrap-anywhere">
          {profile ? (
            <>
              <Text variant="caption" tone="secondary">
                {p.source}
              </Text>
              <dl className="grid gap-(--w-space-4) sm:grid-cols-3">
                {[
                  {
                    label: p.status,
                    value: profile.commercial_status ? p.statuses[profile.commercial_status] : null,
                  },
                  {
                    label: p.inProduction,
                    value:
                      profile.in_production === null ? null : profile.in_production ? p.yes : p.no,
                  },
                  { label: p.launchedOn, value: profile.launched_on },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <dt>
                      <Text as="span" variant="caption" tone="secondary">
                        {label}
                      </Text>
                    </dt>
                    <dd>
                      <Text as="span" variant="body-sm">
                        {value ?? t.common.empty}
                      </Text>
                    </dd>
                  </div>
                ))}
              </dl>
              {[
                { title: p.summary, body: profile.summary },
                { title: p.valueProposition, body: profile.value_proposition },
              ].map(({ title, body }) => (
                <section key={title} className="grid gap-(--w-space-1)">
                  <Heading level={2} variant="label-md">
                    {title}
                  </Heading>
                  <Text variant="body-sm">{body ?? t.common.empty}</Text>
                </section>
              ))}
              <section className="grid gap-(--w-space-2)">
                <Heading level={2} variant="label-md">
                  {p.environments}
                </Heading>
                {profile.environments.length === 0 ? (
                  <Text variant="body-sm">{t.common.empty}</Text>
                ) : (
                  <ul className="grid gap-(--w-space-3) lg:grid-cols-3">
                    {profile.environments.map((environment) => (
                      <li key={environment.name}>
                        <Row
                          label={p.environmentNames[environment.name]}
                          className="flex-wrap wrap-anywhere"
                        >
                          <span className="flex flex-wrap gap-(--w-space-3)">
                            {(
                              [
                                [p.app, environment.app_url],
                                [p.docs, environment.docs_url],
                                [p.api, environment.api_url],
                              ] as const
                            ).map(([label, url]) =>
                              url ? (
                                <TextLink
                                  key={label}
                                  href={url}
                                  external
                                  aria-label={`${label} ${p.environmentNames[environment.name]}`}
                                >
                                  {label}
                                </TextLink>
                              ) : null,
                            )}
                          </span>
                        </Row>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="grid gap-(--w-space-2)">
                <Heading level={2} variant="label-md">
                  {p.clients}
                </Heading>
                {profile.clients.length === 0 ? (
                  <Text variant="body-sm">{t.common.empty}</Text>
                ) : (
                  <ul>
                    {profile.clients.map((client) => (
                      <li key={client.name}>
                        <Row
                          label={client.name}
                          className="flex-wrap wrap-anywhere"
                          actions={
                            client.url ? (
                              <TextLink
                                href={client.url}
                                external
                                aria-label={`${t.common.openExternal} ${client.name}`}
                              >
                                {t.common.openExternal}
                              </TextLink>
                            ) : undefined
                          }
                        >
                          {client.segment && <Badge>{client.segment}</Badge>}
                        </Row>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="grid gap-(--w-space-2)">
                <Heading level={2} variant="label-md">
                  {p.links}
                </Heading>
                {profile.links.length === 0 ? (
                  <Text variant="body-sm">{t.common.empty}</Text>
                ) : (
                  <ul>
                    {profile.links.map((link) => (
                      <li key={`${link.kind}-${link.url}`}>
                        <Row
                          label={link.label}
                          className="flex-wrap wrap-anywhere"
                          actions={
                            <TextLink
                              href={link.url}
                              external
                              aria-label={`${t.common.openExternal} ${link.label}`}
                            >
                              {t.common.openExternal}
                            </TextLink>
                          }
                        >
                          <Badge>{p.linkKinds[link.kind]}</Badge>
                        </Row>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : (
            <EmptyState title={snapshot ? p.none : t.products.noSnapshot} />
          )}
        </Card>
      ),
    },
    {
      value: 'clients',
      label: t.products.tabs.clients,
      icon: 'users',
      content: (
        <Card>
          {!product.clients?.length ? (
            <EmptyState title={t.common.empty} />
          ) : (
            <ul>
              {product.clients.map((relationship) => (
                <li key={relationship.id}>
                  <Row
                    label={relationship.client_name}
                    className="flex-wrap wrap-anywhere"
                    actions={<Badge>{t.products.relationshipSources[relationship.source]}</Badge>}
                  >
                    <Text variant="body-sm">{relationship.client_email}</Text>
                  </Row>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      value: 'links',
      label: t.products.tabs.links,
      icon: 'link',
      content: (
        <Card>
          {product.external_links.length === 0 ? (
            <EmptyState title={t.common.empty} />
          ) : (
            <ul>
              {product.external_links.map((link) => (
                <li key={link.id}>
                  <Row
                    label={localizeSeededText(link.name, locale)}
                    className="flex-wrap wrap-anywhere"
                    actions={
                      <div className="flex flex-wrap items-center gap-(--w-space-2)">
                        <TextLink
                          href={link.url}
                          external
                          aria-label={`${t.common.openExternal} ${localizeSeededText(link.name, locale)}`}
                        >
                          {t.common.openExternal}
                        </TextLink>
                        {canEditLinks && (
                          <div
                            className="flex gap-(--w-space-2)"
                            role="group"
                            aria-label={t.common.actions}
                          >
                            <Button
                              type="button"
                              variant="ghost"
                              size="compact"
                              icon="pencil-simple"
                              aria-label={`${t.common.edit} ${localizeSeededText(link.name, locale)}`}
                              onClick={() => setEditingLink(link)}
                            >
                              {t.common.edit}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="compact"
                              icon="trash"
                              tone="danger"
                              aria-label={`${t.common.delete} ${localizeSeededText(link.name, locale)}`}
                              onClick={() => setDeletingLink(link)}
                            >
                              {t.common.delete}
                            </Button>
                          </div>
                        )}
                      </div>
                    }
                  >
                    <Text variant="body-sm">{localizeSeededText(link.description, locale)}</Text>
                  </Row>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      value: 'public',
      label: t.products.tabs.public,
      icon: 'globe',
      content: (
        <Card className="grid gap-(--w-space-4) wrap-anywhere sm:grid-cols-2">
          {publicContent.map(({ language, label, tagline, description }) => (
            <section key={language} className="grid content-start gap-(--w-space-2)">
              <Heading level={2} variant="label-md">
                {label}
              </Heading>
              <Text variant="body-sm" lang={tagline ? language : locale}>
                {tagline || t.common.empty}
              </Text>
              <Text variant="body-sm" tone="secondary" lang={description ? language : locale}>
                {description || t.common.empty}
              </Text>
            </section>
          ))}
        </Card>
      ),
    },
  ];

  return (
    <div className="grid min-w-0 gap-(--w-space-4)">
      {sentForApproval && <Notice tone="success">{t.approvals.sentForApproval}</Notice>}
      <div className="flex flex-wrap items-end justify-between gap-(--w-space-3)">
        <div className="grid min-w-0 justify-items-start gap-(--w-space-2) wrap-anywhere"></div>
        <div className="flex flex-wrap items-center gap-(--w-space-2)">
          <StatusBadge tone={product.state === 'active' ? 'success' : 'warning'}>
            {t.common[product.state]}
          </StatusBadge>
          <StatusBadge tone={product.is_public ? 'info' : 'neutral'}>
            {product.is_public ? t.common.public : t.common.internal}
          </StatusBadge>
        </div>
      </div>
      <ResponsiveTabs
        key={id}
        label={t.products.detailSections}
        items={[
          ...(snapshot
            ? [
                ...producerTabs({ snapshot, t, locale }),
                {
                  value: 'technical',
                  label: t.technical.tab,
                  icon: 'cpu' as const,
                  content: (
                    <TechnicalProfilePanel
                      productId={product.id}
                      technical={snapshot.catalog?.technical ?? null}
                      canEdit={auth.user?.role === 'owner'}
                    />
                  ),
                },
              ]
            : product.clients
              ? tabs
              : tabs.filter((tab) => tab.value !== 'clients')),
          {
            value: 'attention',
            label: t.attention.title,
            icon: 'bell' as const,
            content: <AttentionPanel product={product.id} />,
          },
          ...(auth.user?.role === 'owner' || auth.user?.role === 'read_only'
            ? [
                {
                  value: 'operations',
                  label: t.products.tabs.operations,
                  icon: 'stack' as const,
                  content: <ProductPlatformPanel productId={product.id} />,
                },
              ]
            : []),
        ]}
        emptyText={t.common.noOptions}
        className="min-w-0"
      />
      {canEditLinks && !snapshot && (
        <>
          <EditLinkDialog
            link={editingLink}
            onClose={() => setEditingLink(null)}
            onSaved={(saved) =>
              updateLinks((links) => links.map((link) => (link.id === saved.id ? saved : link)))
            }
            onRequested={() => setSentForApproval(true)}
          />
          <DeleteRecordDialog
            path={deletingLink ? `/api/v1/links/${deletingLink.id}/` : null}
            name={deletingLink ? localizeSeededText(deletingLink.name, locale) : ''}
            onClose={() => setDeletingLink(null)}
            onDeleted={(requested) => {
              if (requested) {
                setSentForApproval(true);
                return;
              }
              const removed = deletingLink;
              updateLinks((links) => links.filter((link) => link.id !== removed?.id));
            }}
          />
        </>
      )}
    </div>
  );
}
