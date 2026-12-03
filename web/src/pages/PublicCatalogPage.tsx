import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import type { PublicCatalogOverview } from '../types/api';

export function PublicCatalogPage() {
  const { t } = useLanguage();
  const [data, setData] = useState<PublicCatalogOverview | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<PublicCatalogOverview>('/api/v1/public-catalog/').then((res) => {
      if (active) setData(res);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!data) {
    return <p className="text-sm text-fg-muted">{t.common.loading}</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-fg">{t.publicCatalog.title}</h1>
        <p className="mt-1 text-sm text-fg-muted">{t.publicCatalog.subtitle}</p>
      </div>

      <Card>
        <h2 className="mb-3 font-display text-sm font-semibold text-fg">
          {t.publicCatalog.endpoints}
        </h2>
        <div className="flex flex-wrap gap-2">
          {Object.entries(data.endpoints).map(([key, url]) => (
            <code key={key} className="rounded-md bg-subtle px-2.5 py-1 font-mono text-xs text-fg">
              GET {url}
            </code>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-fg">
              {t.publicCatalog.publishedProducts}
            </h2>
            <Badge variant="success">{data.published_products.length}</Badge>
          </div>
          <ul className="divide-y divide-border text-sm">
            {data.published_products.map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2">
                <Link to={`/products/${p.id}`} className="font-medium text-fg hover:underline">
                  {p.name}
                </Link>
                <span className="font-mono text-xs text-fg-muted">{p.slug}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-fg">
              {t.publicCatalog.publishedServices}
            </h2>
            <Badge variant="success">{data.published_services.length}</Badge>
          </div>
          <ul className="divide-y divide-border text-sm">
            {data.published_services.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2">
                <span className="font-medium text-fg">{s.name}</span>
                <span className="font-mono text-xs text-fg-muted">{s.slug}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
