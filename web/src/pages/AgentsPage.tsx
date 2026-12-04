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
import { AgentSpecFields, emptySpec, specOf } from '../components/agents/AgentSpecFields';
import { DEFAULT_SECTIONS, GrantsFields } from '../components/people/GrantsFields';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import { apiMessage, useWorkOptions } from '../lib/work';
import type { Agent, AgentSpec, Grants, IssuedAgentToken, Product } from '../types/api';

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
  const [spec, setSpec] = useState<AgentSpec>(emptySpec);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [editSpec, setEditSpec] = useState<AgentSpec>(emptySpec);
  const [editError, setEditError] = useState<string | null>(null);
  const [allPaused, setAllPaused] = useState(false);
  const { catalog } = useWorkOptions();

  useEffect(() => {
    const request = new AbortController();
    const options = { signal: request.signal };
    Promise.all([
      apiRequest<Agent[]>('/api/v1/agents/', options),
      apiRequest<Product[]>('/api/v1/products/', options),
      apiRequest<{ paused: boolean }>('/api/v1/agents/control/', options),
    ])
      .then(([list, catalogProducts, control]) => {
        if (request.signal.aborted) return;
        setAgents(list);
        setProducts(catalogProducts);
        setAllPaused(control.paused);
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
    setSpec(emptySpec);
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
        body: JSON.stringify({ ...grants, ...spec, name: name.trim(), description }),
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

  async function saveSpec(event: FormEvent) {
    event.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    setEditError(null);
    try {
      await apiRequest<Agent>(`/api/v1/agents/${editing.id}/`, {
        method: 'PATCH',
        body: JSON.stringify(editSpec),
      });
      setEditing(null);
      reload();
    } catch (err) {
      setEditError(apiMessage(err, g.saveError));
    } finally {
      setSaving(false);
    }
  }

  async function post(url: string, body: object = {}) {
    setActionError(false);
    try {
      await apiRequest(url, { method: 'POST', body: JSON.stringify(body) });
      reload();
    } catch {
      setActionError(true);
    }
  }

  const githubIncomplete = (value: AgentSpec) =>
    value.runtime === 'github' && !value.github_workflow;

  const productNames = (ids: number[]) =>
    products.filter((product) => ids.includes(product.id)).map((product) => product.name);

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-center justify-between gap-(--w-space-4)">
        <Text tone="secondary">{g.intro}</Text>
        <div className="flex flex-wrap gap-(--w-space-2)">
          <Button
            type="button"
            variant="secondary"
            icon={allPaused ? 'arrow-right' : 'clock'}
            onClick={() => void post('/api/v1/agents/control/', { paused: !allPaused })}
          >
            {allPaused ? g.resumeAll : g.pauseAll}
          </Button>
          <Button type="button" variant="secondary" icon="plus" onClick={openForm}>
            {g.add}
          </Button>
        </div>
      </div>
      {allPaused && <Notice tone="warning">{g.allPaused}</Notice>}
      {actionError && <Notice tone="danger">{g.actionError}</Notice>}

      <Dialog
        className="m-auto"
        open={editing !== null}
        title={
          <Text as="span" variant="heading-sm">
            {`${g.editSpec}: ${editing?.name ?? ''}`}
          </Text>
        }
        onClose={() => setEditing(null)}
      >
        <form className="w-form-layout mt-(--w-space-4)" onSubmit={saveSpec}>
          <div className="w-form-layout__fields">
            {editError && <Notice tone="danger">{editError}</Notice>}
            <AgentSpecFields value={editSpec} onChange={setEditSpec} catalog={catalog} />
          </div>
          <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
            <Button type="button" variant="secondary" icon="x" onClick={() => setEditing(null)}>
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              icon="check"
              disabled={githubIncomplete(editSpec)}
              disabledReason={t.common.completeFields}
              loading={saving}
              loadingLabel={g.saving}
            >
              {t.common.save}
            </Button>
          </div>
        </form>
      </Dialog>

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
            <AgentSpecFields value={spec} onChange={setSpec} catalog={catalog} />
          </div>
          <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
            <Button type="button" variant="secondary" icon="x" onClick={() => setShowForm(false)}>
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              icon="check"
              disabled={!name.trim() || grants.sections.length === 0 || githubIncomplete(spec)}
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
                {agent.paused ? (
                  <StatusBadge tone="warning">{g.paused}</StatusBadge>
                ) : (
                  agent.status && (
                    <StatusBadge tone={agent.status === 'active' ? 'success' : 'neutral'}>
                      {t.people.statuses[agent.status]}
                    </StatusBadge>
                  )
                )}
              </div>
              {agent.description && (
                <Text variant="body-sm" tone="secondary">
                  {agent.description}
                </Text>
              )}
              <div className="flex flex-wrap gap-(--w-space-2)">
                <Badge>{g.runtimes[agent.runtime]}</Badge>
                <Badge>{t.work.departments[agent.department] ?? agent.department}</Badge>
                <Badge>{g.autonomyLevels[agent.autonomy_level]}</Badge>
                <Badge>{t.profile.roles[agent.role]}</Badge>
                {productNames(agent.products).map((product) => (
                  <Badge key={product}>{product}</Badge>
                ))}
              </div>
              <Text variant="caption" tone="secondary">
                {[
                  agent.budget_per_month_usd
                    ? g.monthSpendBudget
                        .replace('{spend}', agent.indicators.month_cost_usd)
                        .replace('{budget}', agent.budget_per_month_usd)
                    : g.monthSpend.replace('{spend}', agent.indicators.month_cost_usd),
                  g.indicators
                    .replace('{runs}', String(agent.indicators.runs))
                    .replace(
                      '{rate}',
                      agent.indicators.success_rate === null
                        ? g.noRate
                        : `${Math.round(agent.indicators.success_rate * 100)}%`,
                    )
                    .replace('{open}', String(agent.indicators.open_tasks)),
                ].join(' · ')}
              </Text>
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
              <div className="flex flex-wrap gap-(--w-space-2)">
                <Button
                  type="button"
                  size="compact"
                  variant="secondary"
                  icon="pencil-simple"
                  onClick={() => {
                    setEditSpec(specOf(agent));
                    setEditError(null);
                    setEditing(agent);
                  }}
                  aria-label={`${g.editSpec} ${agent.name}`}
                >
                  {g.specification}
                </Button>
                <Button
                  type="button"
                  size="compact"
                  variant="secondary"
                  icon={agent.paused ? 'arrow-right' : 'clock'}
                  onClick={() =>
                    void post(`/api/v1/agents/${agent.id}/${agent.paused ? 'resume' : 'pause'}/`)
                  }
                  aria-label={`${agent.paused ? g.resume : g.pause} ${agent.name}`}
                >
                  {agent.paused ? g.resume : g.pause}
                </Button>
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
