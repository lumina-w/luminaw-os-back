import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@lumina-w/w-ui';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Client } from '../types/api';

export function ClientsPage() {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_crm);

  const [items, setItems] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    try {
      setItems(await apiRequest<Client[]>('/api/v1/clients/'));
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
      await apiRequest<Client>('/api/v1/clients/', {
        method: 'POST',
        body: JSON.stringify({ name, contact_name: contactName, email, phone }),
      });
      setName('');
      setContactName('');
      setEmail('');
      setPhone('');
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save client.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-fg">{t.clients.title}</h1>
        {canEdit && (
          <Button
            type="button"
            variant="primary"
            icon="plus"
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? t.common.cancel : t.clients.add}
          </Button>
        )}
      </div>

      {showForm && canEdit && (
        <Card>
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
            {error && <p className="text-xs text-danger sm:col-span-2">{error}</p>}
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">{t.clients.name}</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="os-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">{t.clients.contact}</label>
              <input
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="os-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">{t.clients.email}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="os-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">{t.clients.phone}</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="os-input"
              />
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
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-subtle/50 text-xs uppercase text-fg-muted">
              <tr>
                <th className="px-4 py-3">{t.clients.name}</th>
                <th className="px-4 py-3">{t.clients.contact}</th>
                <th className="px-4 py-3">{t.clients.email}</th>
                <th className="px-4 py-3">{t.clients.relationships}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((client) => (
                <tr key={client.id} className="hover:bg-subtle/30">
                  <td className="px-4 py-3 font-medium text-fg">{client.name}</td>
                  <td className="px-4 py-3 text-fg-muted">{client.contact_name}</td>
                  <td className="px-4 py-3 text-fg-muted">{client.email}</td>
                  <td className="px-4 py-3">
                    <Badge>{client.relationship_count}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
