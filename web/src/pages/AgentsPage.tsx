import { useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  Code,
  Dialog,
  EmptyState,
  Field,
  Heading,
  Input,
  Notice,
  Row,
  StatusBadge,
  Text,
  Textarea,
} from '@lumina-w/w-ui';
import { DEFAULT_SECTIONS, GrantsFields } from '../components/people/GrantsFields';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Agent, Grants, IssuedAgentToken, Product } from '../types/api';

const emptyGrants: Grants = {
  role: 'read_only',
  products: [],
  sections: DEFAULT_SECTIONS.read_only,
  can_request_changes: false,
};

/** Owner registry of agent principals: role and scope like a person, and API tokens shown once. */
export function AgentsPage() {
  const { locale, t } = useLanguage();
  const g = t.agents;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

  const [agents, setAgents] = useState<Agent[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [grants, setGrants] = useState<Grants>(emptyGrants);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [tokenFor, setTokenFor] = useState<Agent | null>(null);
  const [label, setLabel] = useState('');
  const [issued, setIssued] = useState<IssuedAgentToken | null>(null);
  const [actionError, setActionError] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    const options = { signal: request.signal };
    Promise.all([
      apiRequest<Agent[]>('/api/v1/agents/', options),
      apiRequest<Product[]>('/api/v1/products/', options),
    ])
      .then(([list, catalog]) => {
        if (request.signal.aborted) return;
        setAgents(list);
        setProducts(catalog);
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadFailed(true);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [revision]);

  function reload() {
    setLoading(true);
    setRevision((previous) => previous + 1);
  }

  function openForm() {
    setName('');
    setDescription('');
    setGrants(emptyGrants);
    setFormError(null);
    setShowForm(true);
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || grants.sections.length === 0 || saving) return;
    setSaving(true);
    setFormError(null);
    try {
      await apiRequest<Agent>('/api/v1/agents/', {
        method: 'POST',
        body: JSON.stringify({ ...grants, name: name.trim(), description }),
      });
      setShowForm(false);
      reload();
    } catch (err) {
      const detail =
        err instanceof ApiError &&
        err.status === 400 &&
        err.payload &&
        typeof err.payload === 'object'
          ? Object.values(err.payload as Record<string, string[] | string>).flat()[0]
          : null;
      setFormError(typeof detail === 'string' ? detail : g.saveError);
    } finally {
      setSaving(false);
    }
  }

  async function issue(event: FormEvent) {
    event.preventDefault();
    if (!tokenFor || !label.trim() || saving) return;
    setSaving(true);
    setActionError(false);
    try {
      const token = await apiRequest<IssuedAgentToken>(`/api/v1/agents/${tokenFor.id}/tokens/`, {
        method: 'POST',
        body: JSON.stringify({ label: label.trim() }),
      });
      setTokenFor(null);
      setIssued(token);
      reload();
    } catch {
      setActionError(true);
    } finally {
      setSaving(false);
    }
  }

  async function revoke(agent: Agent, tokenId: number) {
    setActionError(false);
    try {
      await apiRequest(`/api/v1/agents/${agent.id}/tokens/${tokenId}/revoke/`, {
        method: 'POST',
        body: '{}',
      });
      reload();
    } catch {
      setActionError(true);
    }
  }

  const productNames = (ids: number[]) =>
    products.filter((product) => ids.includes(product.id)).map((product) => product.name);

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-center justify-between gap-(--w-space-4)">
        <Text tone="secondary">{g.intro}</Text>
        <Button type="button" variant="secondary" icon="plus" onClick={openForm}>
          {g.add}
        </Button>
      </div>
      {actionError && <Notice tone="danger">{g.actionError}</Notice>}

      <Dialog
        className="m-auto"
        open={showForm}
        title={
          <Text as="span" variant="heading-sm">
            {g.add}
          </Text>
        }
        onClose={() => setShowForm(false)}
      >
        <form className="w-form-layout mt-(--w-space-4)" onSubmit={create}>
          <div className="w-form-layout__fields">
            {formError && <Notice tone="danger">{formError}</Notice>}
            <Field label={g.name} required>
              {(control) => (
                <Input
                  {...control}
                  name="name"
                  maxLength={120}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              )}
            </Field>
            <Field label={g.description}>
              {(control) => (
                <Textarea
                  {...control}
                  name="description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              )}
            </Field>
            <GrantsFields value={grants} products={products} onChange={setGrants} />
          </div>
          <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
            <Button type="button" variant="secondary" icon="x" onClick={() => setShowForm(false)}>
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              icon="check"
              disabled={!name.trim() || grants.sections.length === 0}
              disabledReason={t.common.completeFields}
              loading={saving}
              loadingLabel={g.saving}
            >
              {t.common.create}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        className="m-auto"
        open={tokenFor !== null}
        title={
          <Text as="span" variant="heading-sm">
            {g.issueTitle.replace('{name}', tokenFor?.name ?? '')}
          </Text>
        }
        onClose={() => setTokenFor(null)}
      >
        <form className="w-form-layout mt-(--w-space-4)" onSubmit={issue}>
          <div className="w-form-layout__fields">
            <Field label={g.tokenLabel} required>
              {(control) => (
                <Input
                  {...control}
                  name="label"
                  maxLength={120}
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                />
              )}
            </Field>
          </div>
          <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
            <Button type="button" variant="secondary" icon="x" onClick={() => setTokenFor(null)}>
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              icon="check"
              disabled={!label.trim()}
              disabledReason={t.common.completeFields}
              loading={saving}
              loadingLabel={g.saving}
            >
              {g.issue}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        className="m-auto"
        open={issued !== null}
        title={
          <Text as="span" variant="heading-sm">
            {g.tokenTitle}
          </Text>
        }
        onClose={() => setIssued(null)}
      >
        {issued && (
          <div className="grid gap-(--w-space-4) pt-(--w-space-4)">
            <Notice tone="warning">{g.tokenOnce}</Notice>
            <Text className="min-w-0 break-all">
              <Code>{issued.token}</Code>
            </Text>
            <Button
              type="button"
              icon="copy"
              onClick={() => void navigator.clipboard?.writeText(issued.token)}
            >
              {g.copyToken}
            </Button>
          </div>
        )}
      </Dialog>

      {loading ? (
        <LoadingPage />
      ) : loadFailed ? (
        <Notice tone="danger">{g.loadError}</Notice>
      ) : agents.length === 0 ? (
        <EmptyState title={g.empty} />
      ) : (
        <div className="grid gap-(--w-space-4) lg:grid-cols-2">
          {agents.map((agent) => (
            <Card key={agent.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  {agent.name}
                </Heading>
                {agent.status && (
                  <StatusBadge tone={agent.status === 'active' ? 'success' : 'neutral'}>
                    {t.people.statuses[agent.status]}
                  </StatusBadge>
                )}
              </div>
              {agent.description && (
                <Text variant="body-sm" tone="secondary">
                  {agent.description}
                </Text>
              )}
              <div className="flex flex-wrap gap-(--w-space-2)">
                <Badge>{t.profile.roles[agent.role]}</Badge>
                {productNames(agent.products).map((product) => (
                  <Badge key={product}>{product}</Badge>
                ))}
              </div>
              <Text variant="caption" tone="secondary">
                {agent.sections.map((section) => t.people.sectionNames[section]).join(', ')}
                {agent.can_request_changes && `. ${t.people.canRequestChanges}`}
              </Text>
              {agent.tokens.length > 0 && (
                <ul>
                  {agent.tokens.map((token) => (
                    <li key={token.id}>
                      <Row
                        label={`${token.label} (${token.prefix}...)`}
                        className="flex-wrap wrap-anywhere"
                        actions={
                          token.revoked_at ? (
                            <Badge>{g.revoked}</Badge>
                          ) : (
                            <Button
                              type="button"
                              size="compact"
                              variant="ghost"
                              icon="x"
                              aria-label={`${g.revoke} ${token.label}`}
                              onClick={() => void revoke(agent, token.id)}
                            >
                              {g.revoke}
                            </Button>
                          )
                        }
                      >
                        <Text variant="caption" tone="secondary">
                          {token.last_used_at
                            ? g.lastUsed.replace(
                                '{date}',
                                dates.format(new Date(token.last_used_at)),
                              )
                            : g.neverUsed}
                        </Text>
                      </Row>
                    </li>
                  ))}
                </ul>
              )}
              <div>
                <Button
                  type="button"
                  size="compact"
                  variant="secondary"
                  icon="plus"
                  onClick={() => {
                    setLabel('');
                    setTokenFor(agent);
                  }}
                >
                  {g.issue}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
