import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import type { ToolLink } from '../types/api';

export function ToolsPage() {
  const { t } = useLanguage();
  const [items, setItems] = useState<ToolLink[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<ToolLink[]>('/api/v1/tools/')
      .then((data) => {
        if (active) setItems(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-fg">{t.tools.title}</h1>
      {loading ? (
        <p className="text-sm text-fg-muted">{t.common.loading}</p>
      ) : items.length === 0 ? (
        <Card className="text-sm text-fg-muted">{t.common.empty}</Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((tool) => (
            <Card key={tool.id} className="flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-fg">{tool.name}</h2>
                  {tool.product_name && <Badge>{tool.product_name}</Badge>}
                </div>
                <p className="mt-1.5 text-sm text-fg-muted">{tool.purpose}</p>
              </div>
              <a
                href={tool.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline"
              >
                {t.common.openExternal}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
