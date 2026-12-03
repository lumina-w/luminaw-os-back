import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@lumina-w/w-ui';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Service } from '../types/api';

export function ServicesPage() {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_catalog);

  const [items, setItems] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [scope, setScope] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [isPrimary, setIsPrimary] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    try {
      setItems(await apiRequest<Service[]>('/api/v1/services/'));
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
    try {
      await apiRequest<Service>('/api/v1/services/', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          scope,
          state: 'active',
          is_public: isPublic,
          is_primary: isPrimary,
        }),
      });
      setName('');
      setDescription('');
      setScope('');
      setIsPublic(false);
      setIsPrimary(false);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save service.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-fg">{t.services.title}</h1>
        {canEdit && (
          <Button
            type="button"
            variant="primary"
            icon="plus"
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? t.common.cancel : t.services.add}
          </Button>
        )}
      </div>

      {showForm && canEdit && (
        <Card>
          <form onSubmit={handleCreate} className="space-y-4">
            {error && <p className="text-xs text-danger">{error}</p>}
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="os-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">Description</label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="os-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">{t.services.scope}</label>
              <textarea
                required
                rows={2}
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="os-input"
              />
            </div>
            <div className="flex flex-wrap gap-6 text-sm text-fg">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                <span>{t.common.public}</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                />
                <span>Primary</span>
              </label>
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
