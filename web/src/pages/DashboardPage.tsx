import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import type { DashboardPayload } from '../types/api';

export function DashboardPage() {
  const { t } = useLanguage();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<DashboardPayload>('/api/v1/dashboard/')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Error loading dashboard');
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return <Card className="text-sm text-danger">{error}</Card>;
  }
  if (!data) {
    return <p className="text-sm text-fg-muted">{t.common.loading}</p>;
  }

  const kpis = [
    { label: t.dashboard.activeProducts, value: data.kpis.active_products, to: '/products' },
    { label: t.dashboard.activeServices, value: data.kpis.active_services, to: '/services' },
    { label: t.dashboard.clients, value: data.kpis.total_clients, to: '/clients' },
    { label: t.dashboard.openSales, value: data.kpis.open_opportunities, to: '/opportunities' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-fg">{t.dashboard.title}</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className="block transition-transform hover:-translate-y-0.5"
          >
            <Card>
              <p className="text-xs font-medium text-fg-muted">{item.label}</p>
              <p className="mt-2 font-display text-3xl font-bold text-fg">{item.value}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-fg">
              {t.dashboard.overdueFollowups}
            </h2>
            <Badge variant={data.overdue_followups.length > 0 ? 'danger' : 'neutral'}>
              {data.overdue_followups.length}
            </Badge>
          </div>
          {data.overdue_followups.length === 0 ? (
            <p className="text-sm text-fg-muted">{t.dashboard.noFollowups}</p>
          ) : (
            <ul className="divide-y divide-border">
              {data.overdue_followups.map((opp) => (
                <li key={opp.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-fg">{opp.party_name}</p>
                    <p className="text-xs text-fg-muted">{opp.next_action}</p>
                  </div>
                  <Badge variant="danger">{opp.follow_up_date}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-fg">
              {t.dashboard.todayFollowups}
            </h2>
            <Badge variant="accent">{data.today_followups.length}</Badge>
          </div>
          {data.today_followups.length === 0 ? (
            <p className="text-sm text-fg-muted">{t.dashboard.noFollowups}</p>
          ) : (
            <ul className="divide-y divide-border">
              {data.today_followups.map((opp) => (
                <li key={opp.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-fg">{opp.party_name}</p>
                    <p className="text-xs text-fg-muted">{opp.next_action}</p>
                  </div>
                  <Badge variant="accent">{opp.stage}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 font-display text-base font-semibold text-fg">
          {t.dashboard.activeProducts}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.active_products.map((product) => (
            <Link
              key={product.id}
              to={`/products/${product.id}`}
              className="rounded-lg border border-border bg-subtle/40 p-3.5 transition-colors hover:bg-subtle"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-fg">{product.name}</span>
                <Badge variant={product.is_public ? 'success' : 'neutral'}>
                  {product.is_public ? t.common.public : t.common.internal}
                </Badge>
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-fg-muted">{product.description}</p>
              <p className="mt-2 text-xs font-medium text-fg-muted">
                {product.client_count} {t.common.clientsCount}
              </p>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
