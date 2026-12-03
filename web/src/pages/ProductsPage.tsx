import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@lumina-w/w-ui';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Product } from '../types/api';

export function ProductsPage() {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_catalog);

  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const data = await apiRequest<Product[]>('/api/v1/products/');
      setItems(data);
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
      await apiRequest<Product>('/api/v1/products/', {
        method: 'POST',
        body: JSON.stringify({ name, description, is_public: isPublic, state: 'active' }),
      });
      setName('');
      setDescription('');
      setIsPublic(false);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save product.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-fg">{t.products.title}</h1>
        {canEdit && (
          <Button
            type="button"
            variant="primary"
            icon="plus"
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? t.common.cancel : t.products.add}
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
            <label className="flex items-center gap-2 text-sm text-fg">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
              />
              <span>{t.common.public}</span>
            </label>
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((product) => (
            <Link key={product.id} to={`/products/${product.id}`} className="block">
              <Card className="h-full transition-colors hover:border-border-strong">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-fg">{product.name}</h2>
                  <Badge variant={product.is_public ? 'success' : 'neutral'}>
                    {product.is_public ? t.common.public : t.common.internal}
                  </Badge>
                </div>
                <p className="mt-2 line-clamp-3 text-sm text-fg-muted">{product.description}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-fg-muted">
                  <span>{product.commercial_status}</span>
                  <span>
                    {product.client_count} {t.common.clientsCount}
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
