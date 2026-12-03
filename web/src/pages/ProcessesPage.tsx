import { useEffect, useState } from 'react';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import type { ProcessGuide } from '../types/api';

export function ProcessesPage() {
  const { t } = useLanguage();
  const [items, setItems] = useState<ProcessGuide[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<ProcessGuide[]>('/api/v1/processes/')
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
      <h1 className="font-display text-2xl font-bold text-fg">{t.processes.title}</h1>
      {loading ? (
        <p className="text-sm text-fg-muted">{t.common.loading}</p>
      ) : items.length === 0 ? (
        <Card className="text-sm text-fg-muted">{t.common.empty}</Card>
      ) : (
        <div className="space-y-4">
          {items.map((guide) => (
            <Card key={guide.id} className="space-y-3">
              <div>
                <h2 className="font-display text-base font-semibold text-fg">{guide.title}</h2>
                <p className="mt-1 text-xs text-fg-muted">
                  <strong className="text-fg">{t.processes.whenToUse}:</strong> {guide.when_to_use}
                </p>
              </div>
              {guide.steps.length > 0 && (
                <ol className="space-y-1.5 border-t border-border pt-3 text-sm">
                  {guide.steps.map((step) => (
                    <li key={step.position} className="flex items-start justify-between gap-3">
                      <span className="text-fg">
                        <span className="mr-2 font-mono text-xs text-fg-muted">
                          {step.position}.
                        </span>
                        {step.content}
                      </span>
                      {step.requires_confirmation && (
                        <Badge variant="warning">{t.processes.confirmationRequired}</Badge>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
