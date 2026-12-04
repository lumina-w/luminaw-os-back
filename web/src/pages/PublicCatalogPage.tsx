import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Code,
  EmptyState,
  Notice,
  PageIntro,
  Row,
  SectionHeader,
  Spinner,
  StatusBadge,
  Text,
  TextLink,
  internalNavigation,
} from '@lumina-w/w-ui';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import type { PublicCatalogOverview } from '../types/api';

export function PublicCatalogPage() {
  const { locale, t } = useLanguage();
  const navigate = useNavigate();
  const [data, setData] = useState<PublicCatalogOverview | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<PublicCatalogOverview>('/api/v1/public-catalog/', { signal: request.signal })
      .then((result) => {
        if (!request.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      });
    return () => request.abort();
  }, []);

  const numbers = new Intl.NumberFormat(locale);
  const sections = data
    ? [
        {
          key: 'products',
          title: t.publicCatalog.publishedProducts,
          items: data.published_products,
        },
        {
          key: 'services',
          title: t.publicCatalog.publishedServices,
          items: data.published_services,
        },
      ]
    : [];

  return (
    <div className="grid gap-(--w-space-6)">
      <PageIntro title={t.publicCatalog.title} variant="heading-lg">
        <Text tone="secondary">{t.publicCatalog.subtitle}</Text>
      </PageIntro>

      {failed ? (
        <Notice tone="danger">{t.publicCatalog.loadError}</Notice>
      ) : !data ? (
        <Spinner label={t.common.loading} />
      ) : (
        <>
          <Card as="section" className="grid gap-(--w-space-3)">
            <SectionHeader title={t.publicCatalog.endpoints} variant="heading-xs" />
            <ul className="flex flex-wrap gap-(--w-space-2)">
              {Object.entries(data.endpoints).map(([key, url]) => (
                <li key={key} className="min-w-0 wrap-anywhere">
                  <Code>GET {url}</Code>
                </li>
              ))}
            </ul>
          </Card>

          <div className="grid gap-(--w-space-6) xl:grid-cols-2">
            {sections.map(({ key, title, items }) => (
              <Card as="section" key={key} className="grid min-w-0 content-start gap-(--w-space-3)">
                <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                  <SectionHeader title={title} variant="heading-xs" />
                  <StatusBadge tone="success">{numbers.format(items.length)}</StatusBadge>
                </div>
                {items.length === 0 ? (
                  <EmptyState title={t.common.empty} level={3} />
                ) : (
                  <ul>
                    {items.map(({ id, name, slug }) => (
                      <li key={id}>
                        <Row
                          className="wrap-anywhere"
                          label={
                            key === 'products' ? (
                              <TextLink
                                href={`/products/${id}`}
                                onClick={(event) => {
                                  const destination = internalNavigation(event);
                                  if (destination) {
                                    event.preventDefault();
                                    navigate(destination.pathname);
                                  }
                                }}
                              >
                                {name}
                              </TextLink>
                            ) : (
                              <Text as="span" variant="label-md">
                                {name}
                              </Text>
                            )
                          }
                        >
                          <Code>{slug}</Code>
                        </Row>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
