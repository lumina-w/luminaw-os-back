import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@lumina-w/w-ui';
import { ExternalLink } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Product, ToolLink } from '../types/api';

export function ToolsPage() {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_crm);

  const [items, setItems] = useState<ToolLink[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [purpose, setPurpose] = useState('');
  const [productId, setProductId] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [tools, prods] = await Promise.all([
        apiRequest<ToolLink[]>('/api/v1/tools/'),
        apiRequest<Product[]>('/api/v1/products/'),
      ]);
      setItems(tools);
      setProducts(prods);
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
      await apiRequest<ToolLink>('/api/v1/tools/', {
        method: 'POST',
        body: JSON.stringify({
          name,
          url,
          purpose,
          product: productId ? Number(productId) : null,
        }),
      });
      setName('');
      setUrl('');
      setPurpose('');
      setProductId('');
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save tool.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-fg">{t.tools.title}</h1>
        {canEdit && (
          <Button
            type="button"
            variant="primary"
            icon="plus"
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? t.common.cancel : t.tools.add}
          </Button>
        )}
      </div>

      {showForm && canEdit && (
        <Card>
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
            {error && <p className="text-xs text-danger sm:col-span-2">{error}</p>}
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
              <label className="mb-1 block text-xs font-medium text-fg">{t.tools.url}</label>
              <input
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="os-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">{t.tools.purpose}</label>
              <input
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="os-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">{t.products.title}</label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="os-input"
              >
                <option value="">-</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="primary" icon="check">
                {t.common.save}
              </Button>
            </div>
          </form>
        </Card>
      )}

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
