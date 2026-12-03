import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ExternalLink as ExternalLinkIcon } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import type { ProductDetail } from '../types/api';

type TabKey = 'overview' | 'metrics' | 'clients' | 'links' | 'public';

export function ProductDetailPage() {
  const { id } = useParams();
  const { t } = useLanguage();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [tab, setTab] = useState<TabKey>('overview');

  useEffect(() => {
    if (!id) return;
    let active = true;
    apiRequest<ProductDetail>(`/api/v1/products/${id}/`).then((data) => {
      if (active) setProduct(data);
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (!product) {
    return <p className="text-sm text-fg-muted">{t.common.loading}</p>;
  }

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: t.products.tabs.overview },
    { key: 'metrics', label: t.products.tabs.metrics },
    { key: 'clients', label: t.products.tabs.clients },
    { key: 'links', label: t.products.tabs.links },
    { key: 'public', label: t.products.tabs.public },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/products" className="text-xs text-fg-muted hover:text-fg">
            ← {t.products.title}
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold text-fg">{product.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={product.state === 'active' ? 'success' : 'warning'}>
            {product.state}
          </Badge>
          <Badge variant={product.is_public ? 'accent' : 'neutral'}>
            {product.is_public ? t.common.public : t.common.internal}
          </Badge>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-border pb-2">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === item.key
                ? 'bg-accent-subtle text-accent-text'
                : 'text-fg-muted hover:bg-subtle hover:text-fg'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <Card className="space-y-4">
          <p className="text-sm text-fg">{product.description}</p>
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-fg-muted">{t.products.commercialStatus}</dt>
              <dd className="mt-0.5 font-medium text-fg">{product.commercial_status}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">{t.products.publicUrl}</dt>
              <dd className="mt-0.5 font-medium text-fg">{product.public_url || '-'}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">{t.products.docsUrl}</dt>
              <dd className="mt-0.5 font-medium text-fg">{product.docs_url || '-'}</dd>
            </div>
          </dl>
        </Card>
      )}

      {tab === 'metrics' && (
        <Card>
          {!product.snapshot ? (
            <p className="text-sm text-fg-muted">{t.products.noSnapshot}</p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-fg-muted">{product.snapshot.source}</span>
                <Badge
                  variant={product.snapshot.health.state === 'healthy' ? 'success' : 'warning'}
                >
                  {product.snapshot.health.state}
                </Badge>
              </div>
              {product.snapshot.accounts && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-lg bg-subtle p-3">
                    <p className="text-xs text-fg-muted">{t.products.accountsTotal}</p>
                    <p className="mt-1 font-display text-2xl font-bold text-fg">
                      {product.snapshot.accounts.total}
                    </p>
                  </div>
                  <div className="rounded-lg bg-subtle p-3">
                    <p className="text-xs text-fg-muted">{t.products.accountsActive}</p>
                    <p className="mt-1 font-display text-2xl font-bold text-fg">
                      {product.snapshot.accounts.active}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {tab === 'clients' && (
        <Card>
          {product.clients.length === 0 ? (
            <p className="text-sm text-fg-muted">{t.common.empty}</p>
          ) : (
            <ul className="divide-y divide-border">
              {product.clients.map((rel) => (
                <li key={rel.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-fg">{rel.client_name}</p>
                    <p className="text-xs text-fg-muted">{rel.client_email}</p>
                  </div>
                  <Badge>{rel.source}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'links' && (
        <Card>
          {product.external_links.length === 0 ? (
            <p className="text-sm text-fg-muted">{t.common.empty}</p>
          ) : (
            <ul className="divide-y divide-border">
              {product.external_links.map((link) => (
                <li key={link.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-fg">{link.name}</p>
                    <p className="text-xs text-fg-muted">{link.description}</p>
                  </div>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline"
                  >
                    {t.common.openExternal}
                    <ExternalLinkIcon className="h-3.5 w-3.5" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'public' && (
        <Card className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase text-fg-muted">ES</p>
            <p className="mt-1 font-medium text-fg">{product.public_tagline_es || '-'}</p>
            <p className="mt-1 text-fg-muted">{product.public_description_es || '-'}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-fg-muted">EN</p>
            <p className="mt-1 font-medium text-fg">{product.public_tagline_en || '-'}</p>
            <p className="mt-1 text-fg-muted">{product.public_description_en || '-'}</p>
          </div>
        </Card>
      )}
    </div>
  );
}
