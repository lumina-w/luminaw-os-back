import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  Field,
  Heading,
  Notice,
  Row,
  Select,
  StatusBadge,
  Text,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { RecordCards, RecordForm, type FieldSpec } from '../components/platform/RecordCards';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { apiMessage } from '../lib/work';
import type {
  Client,
  CommercialSummary,
  Contract,
  Demo,
  Opportunity,
  Product,
  Proposal,
  ProposalStatus,
  ProposalTemplate,
  Service,
} from '../types/api';
import { useFetch } from './HubPages';

const PROPOSAL_TONES: Record<ProposalStatus, StatusTone> = {
  draft: 'neutral',
  pending: 'warning',
  approved: 'info',
  sent: 'info',
  accepted: 'success',
  rejected: 'danger',
  withdrawn: 'neutral',
};

function useOptions() {
  const opportunities = useFetch<Opportunity[]>('/api/v1/opportunities/');
  const templates = useFetch<ProposalTemplate[]>('/api/v1/commercial/templates/');
  return {
    opportunities: Array.isArray(opportunities.data) ? opportunities.data : [],
    templates: Array.isArray(templates.data) ? templates.data.filter((item) => item.active) : [],
  };
}

function money(locale: string, amount: string | null, currency: string) {
  if (amount === null || amount === '') return '';
  return `${new Intl.NumberFormat(locale).format(Number(amount))} ${currency}`;
}

function perCurrency(locale: string, values: Record<string, string>) {
  const parts = Object.entries(values).map(([currency, amount]) => money(locale, amount, currency));
  return parts.length ? parts.join(' + ') : '0';
}

/** One POST with its own error notice; reloads the list when it works. */
function ActionButtons({
  actions,
  onDone,
}: {
  actions: { key: string; label: string; url: string; body?: object; primary?: boolean }[];
  onDone: () => void;
}) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(key: string, url: string, body?: object) {
    setBusy(key);
    setError(null);
    try {
      await apiRequest(url, { method: 'POST', body: JSON.stringify(body ?? {}) });
      onDone();
    } catch (err) {
      setError(apiMessage(err, t.work.actionError));
    } finally {
      setBusy(null);
    }
  }

  if (actions.length === 0) return null;
  return (
    <div className="grid gap-(--w-space-2)">
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex flex-wrap gap-(--w-space-2)">
        {actions.map((item) => (
          <Button
            key={item.key}
            type="button"
            size="compact"
            variant={item.primary ? 'primary' : 'secondary'}
            icon={item.primary ? 'check' : 'arrow-bend-down-right'}
            loading={busy === item.key}
            loadingLabel={t.work.saving}
            onClick={() => void run(item.key, item.url, item.body)}
          >
            {item.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** The commercial cycle at a glance: pipeline, conversion, proposals, contracts and renewals. */
export function SalesOverviewPage() {
  const { locale, t } = useLanguage();
  const c = t.cycle;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const { data, loading, failed } = useFetch<CommercialSummary>('/api/v1/commercial/summary/');

  if (loading) return <LoadingPage />;
  if (failed || !data || !data.pipeline) return <Notice tone="danger">{t.work.loadError}</Notice>;

  const rate =
    data.conversion_90d.rate === null
      ? c.noData
      : new Intl.NumberFormat(locale, { style: 'percent' }).format(data.conversion_90d.rate);

  return (
    <div className="grid gap-(--w-space-4) lg:grid-cols-2">
      <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
        <Heading level={2} variant="heading-xs">
          {c.pipeline}
        </Heading>
        <Row label={c.openOpportunities}>
          <Text variant="body-sm">{String(data.pipeline.open)}</Text>
        </Row>
        <Row label={c.pipelineValue}>
          <Text variant="body-sm">{perCurrency(locale, data.pipeline.value)}</Text>
        </Row>
        <Row label={c.byKind}>
          <Text variant="body-sm">
            {Object.entries(data.pipeline.by_kind)
              .map(([kind, count]) => `${c.kinds[kind as Opportunity['kind']] ?? kind}: ${count}`)
              .join(' · ') || c.noData}
          </Text>
        </Row>
      </Card>
      <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
        <Heading level={2} variant="heading-xs">
          {c.conversion}
        </Heading>
        <Row label={c.conversionRate}>
          <Text variant="body-sm">{rate}</Text>
        </Row>
        <Row label={c.wonLost}>
          <Text variant="body-sm">{`${data.conversion_90d.won} / ${data.conversion_90d.lost}`}</Text>
        </Row>
        <Row label={c.upcomingDemos}>
          <Text variant="body-sm">{String(data.demos_upcoming)}</Text>
        </Row>
      </Card>
      <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
        <Heading level={2} variant="heading-xs">
          {c.proposals}
        </Heading>
        {Object.keys(data.proposals).length === 0 ? (
          <Text variant="body-sm" tone="secondary">
            {c.noData}
          </Text>
        ) : (
          Object.entries(data.proposals).map(([status, count]) => (
            <Row key={status} label={c.proposalStatus[status as ProposalStatus] ?? status}>
              <Text variant="body-sm">{String(count)}</Text>
            </Row>
          ))
        )}
      </Card>
      <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
        <Heading level={2} variant="heading-xs">
          {c.contracts}
        </Heading>
        <Row label={c.activeContracts}>
          <Text variant="body-sm">{String(data.contracts.active)}</Text>
        </Row>
        <Row label={c.contractValue}>
          <Text variant="body-sm">{perCurrency(locale, data.contracts.value)}</Text>
        </Row>
        <Text variant="label-md">{c.renewals60}</Text>
        {data.contracts.renewals_60d.length === 0 ? (
          <Text variant="body-sm" tone="secondary">
            {c.noRenewals}
          </Text>
        ) : (
          <ul className="grid gap-(--w-space-1)">
            {data.contracts.renewals_60d.map((item) => (
              <li key={item.id}>
                <Text variant="caption">
                  {`${dates.format(new Date(`${item.renewal_date}T12:00:00`))} · ${item.title} · ${item.client} · ${money(locale, item.value, item.currency)}`}
                </Text>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function AgentDraftDialog({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useLanguage();
  const c = t.cycle;
  const { opportunities, templates } = useOptions();
  const [opportunity, setOpportunity] = useState('');
  const [template, setTemplate] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'info' | 'danger'; text: string } | null>(null);

  async function ask() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiRequest<{ queued: boolean; status?: string; error?: string }>(
        `/api/v1/commercial/opportunities/${opportunity}/draft-proposal/`,
        { method: 'POST', body: JSON.stringify(template ? { template: Number(template) } : {}) },
      );
      if (result.queued) setMessage({ tone: 'info', text: c.agentQueued });
      else if (result.status === 'failed')
        setMessage({ tone: 'danger', text: result.error || t.work.actionError });
      else {
        onDone();
        onClose();
      }
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.actionError) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      className="m-auto"
      open={open}
      title={
        <Text as="span" variant="heading-sm">
          {c.askAgent}
        </Text>
      }
      onClose={onClose}
    >
      <div className="mt-(--w-space-4) grid gap-(--w-space-4)">
        <Text variant="body-sm" tone="secondary">
          {c.agentHelp}
        </Text>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <Field label={c.opportunity} required>
          {(control) => (
            <Select
              {...control}
              name="opportunity"
              options={opportunities
                .filter((item) => item.is_open)
                .map((item) => ({ value: String(item.id), label: item.party_name }))}
              emptyText={t.common.noOptions}
              value={opportunity}
              onValueChange={setOpportunity}
            />
          )}
        </Field>
        <Field label={c.template}>
          {(control) => (
            <Select
              {...control}
              name="template"
              options={templates.map((item) => ({ value: String(item.id), label: item.name }))}
              emptyText={t.common.noOptions}
              value={template}
              onValueChange={setTemplate}
            />
          )}
        </Field>
        <div className="flex justify-center gap-(--w-space-3)">
          <Button type="button" variant="secondary" icon="x" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button
            type="button"
            icon="paper-plane-tilt"
            disabled={!opportunity}
            disabledReason={t.common.completeFields}
            loading={busy}
            loadingLabel={c.drafting}
            onClick={() => void ask()}
          >
            {c.askAgent}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/** Proposals: versions, the owner's approval before sending, and the client's answer. */
export function ProposalsPage() {
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const c = t.cycle;
  const owner = auth.user?.role === 'owner';
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const { opportunities, templates } = useOptions();
  const [revising, setRevising] = useState<Proposal | null>(null);
  const [agentOpen, setAgentOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const canWrite = auth.user?.role !== 'read_only';

  const fields: FieldSpec[] = [
    {
      name: 'opportunity',
      label: c.opportunity,
      kind: 'select',
      required: true,
      numeric: true,
      options: opportunities
        .filter((item) => item.is_open)
        .map((item) => ({ value: String(item.id), label: item.party_name })),
    },
    { name: 'title', label: c.title, required: true, max: 200 },
    {
      name: 'template',
      label: c.template,
      kind: 'select',
      numeric: true,
      options: templates.map((item) => ({ value: String(item.id), label: item.name })),
      helper: c.templateHelp,
    },
    { name: 'amount', label: c.amount, kind: 'number' },
    { name: 'currency', label: c.currency, max: 3, helper: c.currencyHelp },
    { name: 'valid_until', label: c.validUntil, kind: 'date' },
    { name: 'body', label: c.body, kind: 'textarea' },
  ];

  const base = (proposal: Proposal) => `/api/v1/commercial/proposals/${proposal.id}`;

  function moves(proposal: Proposal) {
    const list: { key: string; label: string; url: string; body?: object; primary?: boolean }[] =
      [];
    if (!canWrite) return list;
    if (proposal.status === 'draft')
      list.push({ key: 'submit', label: c.submit, url: `${base(proposal)}/submit/` });
    if (proposal.status === 'pending' && owner)
      list.push({
        key: 'approve',
        label: c.approve,
        url: `${base(proposal)}/approve/`,
        primary: true,
      });
    if ((proposal.status === 'pending' || proposal.status === 'approved') && owner)
      list.push({ key: 'return', label: c.returnToDraft, url: `${base(proposal)}/return/` });
    if (proposal.status === 'approved')
      list.push({
        key: 'sent',
        label: c.markSent,
        url: `${base(proposal)}/mark-sent/`,
        primary: true,
      });
    if (proposal.status === 'sent') {
      list.push({
        key: 'accepted',
        label: c.accepted,
        url: `${base(proposal)}/outcome/`,
        body: { outcome: 'accepted' },
        primary: true,
      });
      list.push({
        key: 'rejected',
        label: c.rejected,
        url: `${base(proposal)}/outcome/`,
        body: { outcome: 'rejected' },
      });
    }
    if (['draft', 'pending', 'approved', 'sent'].includes(proposal.status))
      list.push({ key: 'withdraw', label: c.withdraw, url: `${base(proposal)}/withdraw/` });
    return list;
  }

  return (
    <>
      <RecordCards<Proposal>
        url="/api/v1/commercial/proposals/"
        createUrl="/api/v1/commercial/proposals/"
        createLabel={c.newProposal}
        canCreate={canWrite}
        fields={fields}
        revision={revision}
        emptyText={c.proposalsEmpty}
        toolbar={
          canWrite ? (
            <Button type="button" variant="ghost" icon="cpu" onClick={() => setAgentOpen(true)}>
              {c.askAgent}
            </Button>
          ) : undefined
        }
        render={(proposal, reload) => ({
          title: proposal.title,
          badge: (
            <StatusBadge tone={PROPOSAL_TONES[proposal.status]}>
              {c.proposalStatus[proposal.status]}
            </StatusBadge>
          ),
          body: (
            <>
              <Text variant="caption" tone="secondary">
                {[
                  proposal.opportunity_name,
                  proposal.client_name,
                  proposal.current
                    ? c.version.replace('{number}', String(proposal.current.number))
                    : '',
                  proposal.current
                    ? money(locale, proposal.current.amount, proposal.current.currency)
                    : '',
                  proposal.valid_until
                    ? c.validUntilDate.replace(
                        '{date}',
                        dates.format(new Date(`${proposal.valid_until}T12:00:00`)),
                      )
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <div className="flex flex-wrap gap-(--w-space-2)">
                {proposal.drafted_by_agent && <Badge>{c.byAgent}</Badge>}
                {proposal.approved_by_name && (
                  <Badge>{c.approvedBy.replace('{name}', proposal.approved_by_name)}</Badge>
                )}
              </div>
              {proposal.current && (
                <Text variant="body-sm" className="line-clamp-6 whitespace-pre-wrap">
                  {proposal.current.body}
                </Text>
              )}
              {canWrite && ['draft', 'pending', 'approved'].includes(proposal.status) && (
                <div>
                  <Button
                    type="button"
                    size="compact"
                    variant="ghost"
                    icon="pencil-simple"
                    onClick={() => setRevising(proposal)}
                  >
                    {c.revise}
                  </Button>
                </div>
              )}
              <ActionButtons actions={moves(proposal)} onDone={reload} />
            </>
          ),
        })}
      />
      <RecordForm
        open={revising !== null}
        title={c.revise}
        submitLabel={c.saveVersion}
        url={revising ? `${base(revising)}/revise/` : ''}
        initial={
          revising?.current
            ? {
                body: revising.current.body,
                amount: revising.current.amount ?? '',
                currency: revising.current.currency,
              }
            : undefined
        }
        fields={[
          { name: 'body', label: c.body, kind: 'textarea', required: true },
          { name: 'amount', label: c.amount, kind: 'number' },
          { name: 'currency', label: c.currency, max: 3 },
          { name: 'notes', label: c.versionNotes, max: 300 },
        ]}
        onClose={() => setRevising(null)}
        onSaved={() => setRevision((previous) => previous + 1)}
      />
      <AgentDraftDialog
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        onDone={() => setRevision((previous) => previous + 1)}
      />
    </>
  );
}

/** Proposal templates (owner): reusable text with {client}, {offer}, {amount}, {currency}, {owner}. */
export function ProposalTemplatesPage() {
  const { t } = useLanguage();
  const c = t.cycle;
  return (
    <RecordCards<ProposalTemplate>
      url="/api/v1/commercial/templates/"
      createUrl="/api/v1/commercial/templates/"
      createLabel={c.newTemplate}
      fields={[
        { name: 'name', label: c.templateName, required: true, max: 120 },
        {
          name: 'body',
          label: c.body,
          kind: 'textarea',
          required: true,
          helper: c.placeholders,
        },
      ]}
      emptyText={c.templatesEmpty}
      render={(template) => ({
        title: template.name,
        badge: template.active ? undefined : <Badge>{c.inactive}</Badge>,
        body: (
          <Text variant="body-sm" className="line-clamp-6 whitespace-pre-wrap">
            {template.body}
          </Text>
        ),
      })}
    />
  );
}

/** Contracts with value, billing period and renewal window; a salesperson starts the renewal. */
export function ContractsPage() {
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const c = t.cycle;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const clients = useFetch<Client[]>('/api/v1/clients/');
  const products = useFetch<Product[]>('/api/v1/products/');
  const services = useFetch<Service[]>('/api/v1/services/');
  const [notice, setNotice] = useState<string | null>(null);
  const list = <T,>(data: T[] | null) => (Array.isArray(data) ? data : []);
  const canRenew = auth.user?.role !== 'read_only';
  const day = (value: string | null) =>
    value ? dates.format(new Date(`${value}T12:00:00`)) : c.noDate;

  async function renew(contract: Contract) {
    setNotice(null);
    try {
      const result = await apiRequest<{ created: boolean }>(
        `/api/v1/commercial/contracts/${contract.id}/renew/`,
        { method: 'POST', body: '{}' },
      );
      setNotice(result.created ? c.renewalOpened : c.renewalExists);
    } catch (err) {
      setNotice(apiMessage(err, t.work.actionError));
    }
  }

  return (
    <div className="grid gap-(--w-space-4)">
      {notice && <Notice tone="info">{notice}</Notice>}
      <RecordCards<Contract>
        url="/api/v1/commercial/contracts/"
        createUrl="/api/v1/commercial/contracts/"
        createLabel={c.newContract}
        fields={[
          {
            name: 'client',
            label: c.client,
            kind: 'select',
            required: true,
            numeric: true,
            options: list(clients.data).map((item) => ({
              value: String(item.id),
              label: item.name,
            })),
          },
          { name: 'title', label: c.title, required: true, max: 200 },
          {
            name: 'product',
            label: c.product,
            kind: 'select',
            numeric: true,
            options: list(products.data).map((item) => ({
              value: String(item.id),
              label: item.name,
            })),
          },
          {
            name: 'service',
            label: c.service,
            kind: 'select',
            numeric: true,
            options: list(services.data).map((item) => ({
              value: String(item.id),
              label: item.name,
            })),
          },
          {
            name: 'status',
            label: c.status,
            kind: 'select',
            required: true,
            options: (['draft', 'active', 'ended', 'cancelled'] as const).map((value) => ({
              value,
              label: c.contractStatus[value],
            })),
          },
          { name: 'start_date', label: c.startDate, kind: 'date', required: true },
          { name: 'end_date', label: c.endDate, kind: 'date' },
          { name: 'renewal_date', label: c.renewalDate, kind: 'date' },
          {
            name: 'auto_renew',
            label: c.autoRenew,
            kind: 'select',
            options: [
              { value: 'true', label: c.yes },
              { value: 'false', label: c.no },
            ],
          },
          { name: 'notice_days', label: c.noticeDays, kind: 'number', numeric: true },
          { name: 'value', label: c.value, kind: 'number', required: true },
          { name: 'currency', label: c.currency, required: true, max: 3 },
          {
            name: 'billing',
            label: c.billing,
            kind: 'select',
            required: true,
            options: (['one_off', 'monthly', 'quarterly', 'annual'] as const).map((value) => ({
              value,
              label: c.billingPeriods[value],
            })),
          },
          { name: 'notes', label: c.notes, kind: 'textarea' },
        ]}
        initial={{ status: 'active', billing: 'monthly', auto_renew: 'false', notice_days: '30' }}
        emptyText={c.contractsEmpty}
        render={(contract) => ({
          title: contract.title,
          badge: (
            <StatusBadge
              tone={
                contract.renewal_due
                  ? 'warning'
                  : contract.status === 'active'
                    ? 'success'
                    : 'neutral'
              }
            >
              {contract.renewal_due ? c.renewalDue : c.contractStatus[contract.status]}
            </StatusBadge>
          ),
          body: (
            <>
              <Text variant="caption" tone="secondary">
                {[
                  contract.client_name,
                  contract.product_name ?? contract.service_name,
                  `${money(locale, contract.value, contract.currency)} · ${c.billingPeriods[contract.billing]}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <Text variant="caption">
                {c.period
                  .replace('{start}', day(contract.start_date))
                  .replace('{end}', day(contract.end_date))}
              </Text>
              {contract.renewal_date && (
                <Text variant="caption">
                  {c.renewsOn
                    .replace('{date}', day(contract.renewal_date))
                    .replace('{days}', String(contract.notice_days))}
                  {contract.auto_renew ? ` · ${c.autoRenew}` : ''}
                </Text>
              )}
              {canRenew && contract.status === 'active' && contract.renewal_date && (
                <div>
                  <Button
                    type="button"
                    size="compact"
                    variant="secondary"
                    icon="arrow-bend-down-right"
                    onClick={() => void renew(contract)}
                  >
                    {c.startRenewal}
                  </Button>
                </div>
              )}
            </>
          ),
        })}
      />
    </div>
  );
}

/** Demos per opportunity, with their outcome. */
export function DemosPage() {
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const c = t.cycle;
  const times = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const { opportunities } = useOptions();
  const canWrite = auth.user?.role !== 'read_only';

  async function setOutcome(demo: Demo, outcome: Demo['outcome'], reload: () => void) {
    await apiRequest(`/api/v1/commercial/demos/${demo.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ outcome }),
    });
    reload();
  }

  return (
    <RecordCards<Demo>
      url="/api/v1/commercial/demos/"
      createUrl="/api/v1/commercial/demos/"
      createLabel={c.newDemo}
      canCreate={canWrite}
      fields={[
        {
          name: 'opportunity',
          label: c.opportunity,
          kind: 'select',
          required: true,
          numeric: true,
          options: opportunities.map((item) => ({
            value: String(item.id),
            label: item.party_name,
          })),
        },
        { name: 'scheduled_at', label: c.scheduledAt, kind: 'datetime-local', required: true },
        { name: 'attendees', label: c.attendees, max: 300 },
        { name: 'notes', label: c.notes, kind: 'textarea' },
      ]}
      emptyText={c.demosEmpty}
      render={(demo, reload) => ({
        title: demo.opportunity_name,
        badge: (
          <StatusBadge tone={demo.outcome === 'done' ? 'success' : 'neutral'}>
            {c.demoOutcome[demo.outcome]}
          </StatusBadge>
        ),
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {[times.format(new Date(demo.scheduled_at)), demo.attendees]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {demo.notes && <Text variant="body-sm">{demo.notes}</Text>}
            {canWrite && demo.outcome === 'scheduled' && (
              <div className="flex flex-wrap gap-(--w-space-2)">
                {(['done', 'no_show', 'cancelled'] as const).map((outcome) => (
                  <Button
                    key={outcome}
                    type="button"
                    size="compact"
                    variant="secondary"
                    icon="check"
                    onClick={() => void setOutcome(demo, outcome, reload)}
                  >
                    {c.demoOutcome[outcome]}
                  </Button>
                ))}
              </div>
            )}
          </>
        ),
      })}
    />
  );
}
