import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@lumina-w/w-ui';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Opportunity, Product, Service } from '../types/api';

export function OpportunitiesPage() {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_crm);

  const [items, setItems] = useState<Opportunity[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [partyName, setPartyName] = useState('');
  const [interestKey, setInterestKey] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [followUpDate, setFollowUpDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [winning, setWinning] = useState<Opportunity | null>(null);
  const [newClientName, setNewClientName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [opps, prods, servs] = await Promise.all([
        apiRequest<Opportunity[]>('/api/v1/opportunities/'),
        apiRequest<Product[]>('/api/v1/products/'),
        apiRequest<Service[]>('/api/v1/services/'),
      ]);
      setItems(opps);
      setProducts(prods);
      setServices(servs);
      if (!interestKey) {
        if (prods[0]) setInterestKey(`product:${prods[0].id}`);
        else if (servs[0]) setInterestKey(`service:${servs[0].id}`);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError('');
    const [kind, idStr] = interestKey.split(':');
    const targetId = Number(idStr);
    try {
      await apiRequest<Opportunity>('/api/v1/opportunities/', {
        method: 'POST',
        body: JSON.stringify({
          party_name: partyName,
          product: kind === 'product' ? targetId : null,
          service: kind === 'service' ? targetId : null,
          stage: 'new',
          next_action: nextAction,
          follow_up_date: followUpDate,
        }),
      });
      setPartyName('');
      setNextAction('');
      setShowCreate(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create opportunity.');
    }
  }

  async function handleWin() {
    if (!winning) return;
    setError('');
    try {
      await apiRequest(`/api/v1/opportunities/${winning.id}/win/`, {
        method: 'POST',
        body: JSON.stringify({
          new_client_name: newClientName || winning.party_name,
          contact_name: contactName,
          email,
        }),
      });
      setWinning(null);
      setNewClientName('');
      setContactName('');
      setEmail('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to mark opportunity as won.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-fg">{t.sales.title}</h1>
        {canEdit && (
          <Button
            type="button"
            variant="primary"
            icon="plus"
            onClick={() => setShowCreate((v) => !v)}
          >
            {showCreate ? t.common.cancel : t.sales.add}
          </Button>
        )}
      </div>

      {showCreate && canEdit && (
        <Card>
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
            {error && <p className="text-xs text-danger sm:col-span-2">{error}</p>}
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">{t.sales.party}</label>
              <input
                required
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                className="os-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">{t.sales.interest}</label>
              <select
                required
                value={interestKey}
                onChange={(e) => setInterestKey(e.target.value)}
                className="os-input"
              >
                {products.map((p) => (
                  <option key={`product:${p.id}`} value={`product:${p.id}`}>
                    {p.name}
                  </option>
                ))}
                {services.map((s) => (
                  <option key={`service:${s.id}`} value={`service:${s.id}`}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">{t.sales.followUp}</label>
              <input
                type="date"
                required
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="os-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-fg">{t.sales.nextAction}</label>
              <input
                required
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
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

      {winning && canEdit && (
        <Card className="space-y-4 border-accent/50">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-fg">
              {t.sales.winTitle}: {winning.party_name}
            </h2>
            <button
              type="button"
              onClick={() => setWinning(null)}
              className="text-xs text-fg-muted"
            >
              {t.common.close}
            </button>
          </div>
          {error && <p className="text-xs text-danger">{error}</p>}
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              placeholder={t.sales.newClientName}
              value={newClientName}
              onChange={(e) => setNewClientName(e.target.value)}
              className="os-input"
            />
            <input
              placeholder={t.sales.contactName}
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="os-input"
            />
            <input
              type="email"
              placeholder={t.sales.contactEmail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="os-input"
            />
          </div>
          <Button type="button" variant="primary" icon="check" onClick={handleWin}>
            {t.sales.markWon}
          </Button>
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
                <th className="px-4 py-3">{t.sales.party}</th>
                <th className="px-4 py-3">{t.sales.interest}</th>
                <th className="px-4 py-3">{t.sales.stage}</th>
                <th className="px-4 py-3">{t.sales.followUp}</th>
                {canEdit && <th className="px-4 py-3" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((opp) => (
                <tr key={opp.id} className="hover:bg-subtle/30">
                  <td className="px-4 py-3">
                    <p className="font-medium text-fg">{opp.party_name}</p>
                    <p className="text-xs text-fg-muted">{opp.next_action}</p>
                  </td>
                  <td className="px-4 py-3 text-fg-muted">{opp.interest_name}</td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        opp.stage === 'won' ? 'success' : opp.stage === 'lost' ? 'danger' : 'accent'
                      }
                    >
                      {opp.stage}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-fg-muted">{opp.follow_up_date}</td>
                  {canEdit && (
                    <td className="px-4 py-3 text-right">
                      {opp.is_open && (
                        <Button
                          type="button"
                          size="compact"
                          variant="secondary"
                          icon="check"
                          onClick={() => {
                            setWinning(opp);
                            setNewClientName(opp.party_name);
                          }}
                        >
                          {t.sales.markWon}
                        </Button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
