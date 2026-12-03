import { useEffect, useState } from 'react';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { IntegrationsOverview } from '../types/api';

export function IntegrationsPage() {
  const { t } = useLanguage();
  const [data, setData] = useState<IntegrationsOverview | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<IntegrationsOverview>('/api/v1/integrations/')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active)
          setError(err instanceof ApiError ? err.message : 'Unable to load integrations.');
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-fg">{t.integrations.title}</h1>
        <p className="mt-1 text-sm text-fg-muted">{t.integrations.subtitle}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {data.sources.map((src) => (
          <Card key={src.id} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-fg">{src.name}</h2>
                <p className="font-mono text-xs text-fg-muted">{src.slug}</p>
              </div>
              <Badge
                variant={
                  src.health.state === 'healthy'
                    ? 'success'
                    : src.circuit_open
                      ? 'danger'
                      : 'warning'
                }
              >
                {src.health.state}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {src.health.capabilities.map((cap) => (
                <Badge key={cap}>{cap}</Badge>
              ))}
            </div>
          </Card>
        ))}
      </div>

      <Card className="overflow-x-auto p-0">
        <div className="border-b border-border px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-fg">
            {t.integrations.recentRuns}
          </h2>
        </div>
        {data.runs.length === 0 ? (
          <p className="p-4 text-sm text-fg-muted">{t.common.empty}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-subtle/50 uppercase text-fg-muted">
              <tr>
                <th className="px-4 py-2.5">Source</th>
                <th className="px-4 py-2.5">Kind</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Started</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.runs.map((run) => (
                <tr key={run.id}>
                  <td className="px-4 py-2.5 font-mono text-fg">{run.source_slug}</td>
                  <td className="px-4 py-2.5 text-fg-muted">{run.kind}</td>
                  <td className="px-4 py-2.5">
                    <Badge variant={run.status === 'succeeded' ? 'success' : 'danger'}>
                      {run.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-fg-muted">{run.started_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
