import { useEffect, useState } from 'react';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import type { Service } from '../types/api';

export function ServicesPage() {
  const { t } = useLanguage();
  const [items, setItems] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<Service[]>('/api/v1/services/')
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
      <h1 className="font-display text-2xl font-bold text-fg">{t.services.title}</h1>
      {loading ? (
        <p className="text-sm text-fg-muted">{t.common.loading}</p>
      ) : items.length === 0 ? (
        <Card className="text-sm text-fg-muted">{t.common.empty}</Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((service) => (
            <Card key={service.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-fg">{service.name}</h2>
                <Badge variant={service.is_public ? 'success' : 'neutral'}>
                  {service.is_public ? t.common.public : t.common.internal}
                </Badge>
              </div>
              <p className="text-sm text-fg-muted">{service.description}</p>
              <p className="text-xs text-fg-muted">
                <strong className="text-fg">{t.services.scope}:</strong> {service.scope}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
