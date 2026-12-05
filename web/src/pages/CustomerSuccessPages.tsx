import { useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  Field,
  Heading,
  Input,
  Notice,
  Row,
  Stat,
  StatusBadge,
  Text,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { RecordCards } from '../components/platform/RecordCards';
import {
  AgentButton,
  Moves,
  SEVERITY,
  choices,
  useDates,
  useProductChoices,
  type Move,
} from '../components/platform/shared';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { apiMessage } from '../lib/work';
import type {
  CancellationRecord,
  ChurnRiskRecord,
  HelpArticleRecord,
  OnboardingRecord,
  ProcessGuide,
  SatisfactionRecord,
  SatisfactionSummary,
  SupportOverview,
  SupportPolicy,
  Ticket,
  TicketMessageRecord,
  TicketPriority,
} from '../types/api';
import { useFetch } from './HubPages';

const STATUS_TONES: Record<Ticket['status'], StatusTone> = {
  new: 'info',
  open: 'warning',
  waiting: 'neutral',
  resolved: 'success',
  closed: 'neutral',
};

const LEVEL_TONES: Record<ChurnRiskRecord['level'], StatusTone> = {
  low: 'info',
  medium: 'warning',
  high: 'danger',
};

const CANCELLATION_TONES: Record<CancellationRecord['status'], StatusTone> = {
  reported: 'warning',
  analyzed: 'info',
  recovery: 'info',
  recovered: 'success',
  lost: 'neutral',
};

const PRIORITIES: TicketPriority[] = ['low', 'medium', 'high', 'critical'];

function percent(share: number | null) {
  return share === null ? null : `${Math.round(share * 1000) / 10}%`;
}

function SatisfactionStats({ data }: { data: SatisfactionSummary }) {
  const { t } = useLanguage();
  const s = t.phase5.support;
  const none = t.phase5.marketing.notApplicable;
  return (
    <div className="grid gap-(--w-space-4) sm:grid-cols-3">
      <Stat
        label={s.csatShare}
        value={percent(data.csat_satisfied_share) ?? none}
        note={s.responses.replace('{count}', String(data.csat_responses))}
      />
      <Stat
        label={s.csatAverage}
        value={data.csat_average === null ? none : String(data.csat_average)}
      />
      <Stat
        label={s.nps}
        value={data.nps === null ? none : String(data.nps)}
        note={s.npsDetail
          .replace('{promoters}', String(data.promoters))
          .replace('{detractors}', String(data.detractors))}
      />
    </div>
  );
}

/** Open tickets, late ones, response time, satisfaction, onboardings, churn risk and cancellations. */
export function SupportOverviewPage() {
  const { t } = useLanguage();
  const s = t.phase5.support;
  const { data, loading, failed } = useFetch<SupportOverview>('/api/v1/support/overview/');
  if (loading) return <LoadingPage />;
  if (failed || !data) return <Notice tone="danger">{t.work.loadError}</Notice>;
  return (
    <div className="grid gap-(--w-space-6)">
      <div className="grid gap-(--w-space-4) sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={s.openTickets}
          value={String(data.open)}
          note={PRIORITIES.filter((key) => data.by_priority[key])
            .map((key) => `${data.by_priority[key]} ${s.priorities[key].toLowerCase()}`)
            .join(', ')}
        />
        <Stat label={s.missed} value={String(data.breached_open)} />
        <Stat label={s.created30} value={String(data.created_30d)} />
        <Stat label={s.resolved30} value={String(data.resolved_30d)} />
        <Stat
          label={s.medianResponse}
          value={
            data.median_first_response_hours === null
              ? t.phase5.marketing.notApplicable
              : s.hours.replace('{hours}', String(data.median_first_response_hours))
          }
        />
        <Stat label={s.onboardingsActive} value={String(data.onboardings_active)} />
        <Stat label={s.highRisk} value={String(data.churn_risk.high ?? 0)} />
        <Stat label={s.cancellationsOpen} value={String(data.cancellations_open)} />
      </div>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {s.satisfaction30}
        </Heading>
        <SatisfactionStats data={data.satisfaction_30d} />
      </section>
    </div>
  );
}

function Conversation({ ticket, revision }: { ticket: number; revision: number }) {
  const { t } = useLanguage();
  const s = t.phase5.support;
  const dates = useDates();
  const { data, loading, failed, reload } = useFetch<TicketMessageRecord[]>(
    `/api/v1/support/tickets/${ticket}/messages/`,
  );
  useEffect(() => {
    if (revision) reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision]);
  if (loading && !data) return <LoadingPage />;
  if (failed || !Array.isArray(data)) return <Notice tone="danger">{t.work.loadError}</Notice>;
  return (
    <div className="grid gap-(--w-space-2)">
      {data.map((message) => (
        <Card key={message.id} className="grid gap-(--w-space-1) wrap-anywhere">
          <Text variant="caption" tone="secondary">
            {`${message.from_customer ? s.fromCustomer : message.internal ? s.internal : (message.author_name ?? s.team)} · ${dates.when(message.created_at)}`}
          </Text>
          <Text variant="body-sm" className="whitespace-pre-wrap">
            {message.body}
          </Text>
        </Card>
      ))}
    </div>
  );
}

function TicketCard({ ticket, reload }: { ticket: Ticket; reload: () => void }) {
  const { t } = useLanguage();
  const s = t.phase5.support;
  const dates = useDates();
  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const base = `/api/v1/support/tickets/${ticket.id}`;
  const active = ['new', 'open', 'waiting'].includes(ticket.status);
  const done = () => {
    setRevision((previous) => previous + 1);
    reload();
  };
  const message = (key: string, label: string, body?: Record<string, boolean>): Move => ({
    key,
    label,
    url: `${base}/messages/`,
    icon: key === 'note' ? 'pencil-simple' : 'paper-plane-tilt',
    primary: key === 'reply',
    fields: [{ name: 'body', label: s.message, kind: 'textarea', required: true }],
    initial:
      key === 'reply' && ticket.suggested_reply ? { body: ticket.suggested_reply } : undefined,
    body,
  });
  const moves: Move[] = active
    ? [
        message('reply', s.reply),
        message('note', s.note, { internal: true }),
        message('customer', s.customerReply, { from_customer: true }),
        { key: 'resolve', label: s.resolve, url: `${base}/resolve/` },
      ]
    : ticket.status === 'resolved'
      ? [
          { key: 'close', label: s.close, url: `${base}/close/` },
          { key: 'reopen', label: s.reopen, url: `${base}/reopen/`, icon: 'arrow-left' },
        ]
      : [{ key: 'reopen', label: s.reopen, url: `${base}/reopen/`, icon: 'arrow-left' }];
  if (active && !ticket.engineering_task && ['bug', 'incident'].includes(ticket.category))
    moves.push({
      key: 'escalate',
      label: s.escalate,
      url: `${base}/escalate/`,
      icon: 'arrow-right',
    });

  return (
    <>
      <div className="flex flex-wrap gap-(--w-space-2)">
        <StatusBadge tone={SEVERITY[ticket.priority]}>{s.priorities[ticket.priority]}</StatusBadge>
        <Badge>{s.categories[ticket.category]}</Badge>
        <Badge>{s.channels[ticket.channel]}</Badge>
        {ticket.overdue && <StatusBadge tone="danger">{s.overdue}</StatusBadge>}
        {ticket.breached && !ticket.overdue && (
          <StatusBadge tone="warning">{s.breached}</StatusBadge>
        )}
      </div>
      <Text variant="caption" tone="secondary">
        {[
          ticket.requester_name,
          ticket.client_name,
          ticket.product_name,
          ticket.assignee_name,
          ticket.first_response_due &&
            ticket.resolution_due &&
            s.deadlines
              .replace('{answer}', dates.when(ticket.first_response_due))
              .replace('{resolve}', dates.when(ticket.resolution_due)),
          ticket.first_responded_at &&
            s.answered.replace('{date}', dates.when(ticket.first_responded_at)),
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      <Text variant="body-sm" className="whitespace-pre-wrap">
        {ticket.body}
      </Text>
      {ticket.triage_summary && (
        <Row label={s.triageSummary}>
          <Text variant="body-sm">{ticket.triage_summary}</Text>
        </Row>
      )}
      {ticket.suggested_reply && (
        <Row label={s.suggested}>
          <Text variant="body-sm" className="whitespace-pre-wrap">
            {ticket.suggested_reply}
          </Text>
        </Row>
      )}
      {ticket.engineering_task_status && (
        <Text variant="caption" tone="secondary">
          {s.engineering.replace(
            '{status}',
            t.work.statuses[ticket.engineering_task_status as keyof typeof t.work.statuses] ??
              ticket.engineering_task_status,
          )}
        </Text>
      )}
      {ticket.incident_title && (
        <Text variant="caption" tone="secondary">
          {s.incident.replace('{title}', ticket.incident_title)}
        </Text>
      )}
      {active && <AgentButton url={`${base}/triage/`} label={s.triage} onDone={reload} />}
      <Moves onDone={done} moves={moves} />
      <div>
        <Button
          type="button"
          size="compact"
          variant="secondary"
          icon="chat-circle"
          onClick={() => setOpen(!open)}
        >
          {s.conversation}
        </Button>
      </div>
      {open && <Conversation ticket={ticket.id} revision={revision} />}
    </>
  );
}

export function TicketsPage() {
  const { t } = useLanguage();
  const s = t.phase5.support;
  const products = useProductChoices(t.phase5.none);
  return (
    <RecordCards<Ticket>
      url="/api/v1/support/tickets/?open=true"
      createUrl="/api/v1/support/tickets/"
      createLabel={s.addTicket}
      canCreate
      initial={{ channel: 'email', category: 'question', priority: 'medium' }}
      fields={[
        {
          name: 'product',
          label: t.phase5.product,
          kind: 'select',
          options: products,
          numeric: true,
        },
        { name: 'requester_name', label: s.requester, required: true, max: 160 },
        { name: 'requester_email', label: s.email, max: 254 },
        { name: 'subject', label: s.subject, required: true, max: 200 },
        { name: 'body', label: s.body, kind: 'textarea', required: true },
        { name: 'channel', label: s.channel, kind: 'select', options: choices(s.channels) },
        { name: 'category', label: s.category, kind: 'select', options: choices(s.categories) },
        { name: 'priority', label: s.priority, kind: 'select', options: choices(s.priorities) },
      ]}
      emptyText={s.noTickets}
      render={(ticket, reload) => ({
        title: ticket.subject,
        badge: (
          <StatusBadge tone={STATUS_TONES[ticket.status]}>{s.statuses[ticket.status]}</StatusBadge>
        ),
        body: <TicketCard ticket={ticket} reload={reload} />,
      })}
    />
  );
}

/** Service levels per priority; only the owner changes them. */
export function SupportPolicyPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const s = t.phase5.support;
  const owner = auth.user?.role === 'owner';
  const { data, loading, failed } = useFetch<SupportPolicy>('/api/v1/support/policy/');
  const [targets, setTargets] = useState<SupportPolicy['targets'] | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setTargets(data.targets);
  }, [data]);

  if (loading || (!targets && !failed)) return <LoadingPage />;
  if (failed || !targets) return <Notice tone="danger">{t.work.loadError}</Notice>;

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await apiRequest('/api/v1/support/policy/', {
        method: 'PATCH',
        body: JSON.stringify({ targets }),
      });
      setMessage({ tone: 'success', text: s.policySaved });
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.saveError) });
    } finally {
      setSaving(false);
    }
  }

  const current = targets;
  return (
    <Card as="section" className="grid gap-(--w-space-4)">
      <Text variant="body-sm" tone="secondary">
        {s.policyHelp}
      </Text>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <form className="grid gap-(--w-space-4)" onSubmit={save}>
        {PRIORITIES.map((priority) => (
          <div key={priority} className="grid gap-(--w-space-3) sm:grid-cols-3 sm:items-end">
            <Text variant="label-md">{s.priorities[priority]}</Text>
            {([0, 1] as const).map((index) => (
              <Field key={index} label={index === 0 ? s.firstResponse : s.resolution}>
                {(control) => (
                  <Input
                    {...control}
                    type="number"
                    name={`${priority}-${index}`}
                    min={1}
                    disabled={!owner}
                    disabledReason={t.phase3.security.ownerOnly}
                    value={String(current[priority][index])}
                    onChange={(event) => {
                      const pair: [number, number] = [...current[priority]];
                      pair[index] = Number(event.target.value);
                      setTargets({ ...current, [priority]: pair });
                    }}
                  />
                )}
              </Field>
            ))}
          </div>
        ))}
        {owner && (
          <div>
            <Button type="submit" icon="check" loading={saving} loadingLabel={t.work.saving}>
              {t.phase5.save}
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}

export function OnboardingPage() {
  const { t } = useLanguage();
  const s = t.phase5.support;
  const dates = useDates();
  const products = useProductChoices(t.phase5.none);
  const guides = useFetch<ProcessGuide[]>('/api/v1/processes/');
  const guideOptions = [
    { value: '', label: s.noGuide },
    ...(Array.isArray(guides.data) ? guides.data : []).map((guide) => ({
      value: String(guide.id),
      label: guide.title,
    })),
  ];
  return (
    <RecordCards<OnboardingRecord>
      url="/api/v1/support/onboardings/"
      createUrl="/api/v1/support/onboardings/"
      createLabel={s.addOnboarding}
      canCreate
      fields={[
        { name: 'customer', label: s.customer, required: true, max: 160 },
        {
          name: 'product',
          label: t.phase5.product,
          kind: 'select',
          options: products,
          numeric: true,
        },
        { name: 'started_on', label: s.startedOn, kind: 'date', required: true },
        { name: 'target_on', label: s.targetOn, kind: 'date' },
        { name: 'guide', label: s.guide, kind: 'select', options: guideOptions, numeric: true },
        { name: 'notes', label: s.notes, kind: 'textarea' },
      ]}
      emptyText={s.noOnboardings}
      render={(onboarding, reload) => ({
        title: onboarding.customer,
        badge: (
          <StatusBadge
            tone={
              onboarding.status === 'done'
                ? 'success'
                : onboarding.status === 'stalled'
                  ? 'warning'
                  : 'info'
            }
          >
            {s.onboardingStatus[onboarding.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {[
                onboarding.product_name,
                onboarding.owner_name,
                dates.day(onboarding.started_on),
                onboarding.target_on && `${s.targetOn}: ${dates.day(onboarding.target_on)}`,
                s.progress
                  .replace('{done}', String(onboarding.progress.done))
                  .replace('{total}', String(onboarding.progress.total)),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {onboarding.steps.map((step) => (
              <div
                key={step.id}
                className="flex flex-wrap items-center justify-between gap-(--w-space-2)"
              >
                <Text variant="body-sm" tone={step.done_at ? 'secondary' : undefined}>
                  {`${step.position}. ${step.title}`}
                </Text>
                <Moves
                  onDone={reload}
                  moves={[
                    {
                      key: `step-${step.id}`,
                      label: step.done_at ? s.undo : s.markDone,
                      url: `/api/v1/support/onboardings/${onboarding.id}/step/`,
                      icon: step.done_at ? 'arrow-left' : 'check',
                      body: { step: step.id, done: !step.done_at },
                    },
                  ]}
                />
              </div>
            ))}
          </>
        ),
      })}
    />
  );
}

export function SatisfactionPage() {
  const { t } = useLanguage();
  const s = t.phase5.support;
  const dates = useDates();
  const products = useProductChoices(t.phase5.none);
  const [revision, setRevision] = useState(0);
  const summary = useFetch<SatisfactionSummary>(
    `/api/v1/support/satisfaction/summary/?r=${revision}`,
  );
  return (
    <div className="grid gap-(--w-space-6)">
      {summary.data && <SatisfactionStats data={summary.data} />}
      <RecordCards<SatisfactionRecord>
        url="/api/v1/support/satisfaction/"
        createUrl="/api/v1/support/satisfaction/"
        createLabel={s.addResponse}
        canCreate
        initial={{ kind: 'csat' }}
        onCreated={() => setRevision((previous) => previous + 1)}
        fields={[
          { name: 'kind', label: s.kind, kind: 'select', options: choices(s.kinds) },
          { name: 'score', label: s.score, kind: 'number', numeric: true, required: true },
          {
            name: 'product',
            label: t.phase5.product,
            kind: 'select',
            options: products,
            numeric: true,
          },
          { name: 'comment', label: s.comment, kind: 'textarea' },
          { name: 'responded_at', label: s.respondedAt, kind: 'datetime-local', required: true },
        ]}
        emptyText={s.noResponses}
        render={(row) => ({
          title: `${s.kinds[row.kind]}: ${row.score}`,
          badge: row.product_name ? <Badge>{row.product_name}</Badge> : undefined,
          body: (
            <>
              <Text variant="caption" tone="secondary">
                {[row.client_name, dates.when(row.responded_at)].filter(Boolean).join(' · ')}
              </Text>
              {row.comment && <Text variant="body-sm">{row.comment}</Text>}
            </>
          ),
        })}
      />
    </div>
  );
}

export function ChurnRiskPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const s = t.phase5.support;
  const [revision, setRevision] = useState(0);
  return (
    <RecordCards<ChurnRiskRecord>
      url="/api/v1/support/churn-risks/"
      revision={revision}
      toolbar={
        auth.user?.role === 'owner' ? (
          <Moves
            onDone={() => setRevision((previous) => previous + 1)}
            moves={[
              {
                key: 'recompute',
                label: s.recompute,
                url: '/api/v1/support/churn-risks/recompute/',
                icon: 'clock',
              },
            ]}
          />
        ) : undefined
      }
      emptyText={s.noRisks}
      render={(risk, reload) => ({
        title: risk.customer,
        badge: <StatusBadge tone={LEVEL_TONES[risk.level]}>{s.levels[risk.level]}</StatusBadge>,
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {[risk.product_name, s.score100.replace('{score}', String(risk.score))]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <div className="flex flex-wrap gap-(--w-space-2)">
              {risk.signals.map((signal) => (
                <Badge
                  key={signal.key}
                >{`${s.signals[signal.key] ?? signal.key} +${signal.points}`}</Badge>
              ))}
            </div>
            {risk.analysis && (
              <Row label={s.analysis}>
                <Text variant="body-sm">{risk.analysis}</Text>
              </Row>
            )}
            {risk.actions.length > 0 && (
              <Row label={s.recommended}>
                <Text variant="body-sm">{risk.actions.join(' · ')}</Text>
              </Row>
            )}
            <AgentButton
              url={`/api/v1/support/churn-risks/${risk.id}/analyze/`}
              label={s.analyze}
              onDone={reload}
            />
          </>
        ),
      })}
    />
  );
}

export function CancellationsPage() {
  const { t } = useLanguage();
  const s = t.phase5.support;
  const dates = useDates();
  return (
    <RecordCards<CancellationRecord>
      url="/api/v1/support/cancellations/"
      emptyText={s.noCancellations}
      render={(item, reload) => {
        const open = !['recovered', 'lost'].includes(item.status);
        const base = `/api/v1/support/cancellations/${item.id}`;
        return {
          title: item.customer,
          badge: (
            <StatusBadge tone={CANCELLATION_TONES[item.status]}>
              {s.cancellationStatus[item.status]}
            </StatusBadge>
          ),
          body: (
            <>
              <Text variant="caption" tone="secondary">
                {[
                  item.product_name,
                  s.reportedOn.replace('{date}', dates.day(item.reported_at)),
                  item.scheduled && s.scheduled,
                  item.crm_updated_at && s.crmUpdated,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {item.reason && (
                <Row label={s.reason}>
                  <Text variant="body-sm">{item.reason}</Text>
                </Row>
              )}
              {item.analysis && (
                <Row label={s.analysis}>
                  <Text variant="body-sm" className="whitespace-pre-wrap">
                    {item.analysis}
                  </Text>
                </Row>
              )}
              {item.recoverable !== null && (
                <Badge>{item.recoverable ? s.recoverable : s.notRecoverable}</Badge>
              )}
              {item.recovery_offer && (
                <Row label={s.offer}>
                  <Text variant="body-sm">{item.recovery_offer}</Text>
                </Row>
              )}
              {item.proposal_title && (
                <Text variant="caption" tone="secondary">
                  {s.proposal
                    .replace('{title}', item.proposal_title)
                    .replace('{status}', s.proposalStatus[item.proposal_status ?? ''] ?? '')}
                </Text>
              )}
              {item.result_note && <Text variant="body-sm">{item.result_note}</Text>}
              {open && (
                <>
                  <AgentButton url={`${base}/analyze/`} label={s.analyze} onDone={reload} />
                  <Moves
                    onDone={reload}
                    moves={[
                      {
                        key: 'reason',
                        label: s.editReason,
                        url: `${base}/`,
                        method: 'PATCH',
                        icon: 'pencil-simple',
                        fields: [
                          { name: 'reason', label: s.reason, kind: 'textarea', required: true },
                        ],
                        initial: { reason: item.reason },
                      },
                      ...(item.opportunity
                        ? []
                        : [
                            {
                              key: 'recover',
                              label: s.recover,
                              url: `${base}/recover/`,
                              icon: 'cpu' as const,
                            },
                          ]),
                      {
                        key: 'close',
                        label: s.closeAs,
                        url: `${base}/close/`,
                        primary: true,
                        fields: [
                          {
                            name: 'outcome',
                            label: s.outcome,
                            kind: 'select',
                            required: true,
                            options: choices(s.outcomes),
                          },
                          { name: 'note', label: s.resultNote, kind: 'textarea' },
                        ],
                      },
                    ]}
                  />
                </>
              )}
            </>
          ),
        };
      }}
    />
  );
}

export function HelpCenterPage() {
  const { t } = useLanguage();
  const s = t.phase5.support;
  const products = useProductChoices(t.phase5.company);
  const fields = [
    { name: 'title', label: s.title, required: true, max: 200 },
    { name: 'slug', label: s.slug, required: true, max: 120 },
    {
      name: 'product',
      label: t.phase5.product,
      kind: 'select' as const,
      options: products,
      numeric: true,
    },
    {
      name: 'language',
      label: t.phase5.marketing.language,
      kind: 'select' as const,
      options: choices(t.phase5.marketing.languages),
    },
    { name: 'summary', label: s.summary, max: 300 },
    { name: 'body', label: s.articleBody, kind: 'textarea' as const, required: true },
  ];
  return (
    <RecordCards<HelpArticleRecord>
      url="/api/v1/support/help-articles/"
      createUrl="/api/v1/support/help-articles/"
      createLabel={s.addArticle}
      canCreate
      initial={{ language: 'es' }}
      fields={fields}
      emptyText={s.noArticles}
      render={(article, reload) => ({
        title: article.title,
        badge: (
          <StatusBadge tone={article.published ? 'success' : 'neutral'}>
            {article.published ? s.published : s.unpublished}
          </StatusBadge>
        ),
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {[
                article.product_name ?? t.phase5.company,
                t.phase5.marketing.languages[article.language],
                `/${article.slug}`,
              ].join(' · ')}
            </Text>
            {article.summary && <Text variant="body-sm">{article.summary}</Text>}
            <Moves
              onDone={reload}
              moves={[
                {
                  key: 'edit',
                  label: t.phase5.edit,
                  url: `/api/v1/support/help-articles/${article.id}/`,
                  method: 'PATCH',
                  icon: 'pencil-simple',
                  fields: fields.filter((field) => field.name !== 'product'),
                  initial: {
                    title: article.title,
                    slug: article.slug,
                    language: article.language,
                    summary: article.summary,
                    body: article.body,
                  },
                },
                {
                  key: 'publish',
                  label: article.published ? s.unpublish : s.publish,
                  url: `/api/v1/support/help-articles/${article.id}/`,
                  method: 'PATCH',
                  icon: article.published ? 'eye-slash' : 'globe',
                  body: { published: !article.published },
                },
              ]}
            />
          </>
        ),
      })}
    />
  );
}
