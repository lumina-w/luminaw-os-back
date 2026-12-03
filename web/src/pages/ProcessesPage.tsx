import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@lumina-w/w-ui';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { ProcessGuide } from '../types/api';

export function ProcessesPage() {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_crm);

  const [items, setItems] = useState<ProcessGuide[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [whenToUse, setWhenToUse] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    try {
      setItems(await apiRequest<ProcessGuide[]>('/api/v1/processes/'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError('');
    const steps = stepsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((raw, idx) => {
        const requiresConfirmation = raw.startsWith('[confirm]');
        return {
          position: idx + 1,
          content: requiresConfirmation ? raw.replace('[confirm]', '').trim() : raw,
          requires_confirmation: requiresConfirmation,
        };
      });

    try {
      await apiRequest<ProcessGuide>('/api/v1/processes/', {
        method: 'POST',
        body: JSON.stringify({ title, when_to_use: whenToUse, steps }),
      });
      setTitle('');
      setWhenToUse('');
      setStepsText('');
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save guide.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-fg">{t.processes.title}</h1>
        {canEdit && (
          <Button
            type="button"
            variant="primary"
            icon="plus"
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? t.common.cancel : t.processes.add}
          </Button>
        )}
      </div>

      {showForm && canEdit && (
        <Card>
          <form onSubmit={handleCreate} className="space-y-4">
            {error && <p className="text-xs text-danger">{error}</p>}
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="os-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">
                {t.processes.whenToUse}
              </label>
              <textarea
                required
                rows={2}
                value={whenToUse}
                onChange={(e) => setWhenToUse(e.target.value)}
                className="os-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">
                {t.processes.steps} (one per line, prefix [confirm] when required)
              </label>
              <textarea
                rows={4}
                value={stepsText}
                onChange={(e) => setStepsText(e.target.value)}
                className="os-input font-mono text-xs"
              />
            </div>
            <Button type="submit" variant="primary" icon="check">
              {t.common.save}
            </Button>
          </form>
        </Card>
      )}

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
