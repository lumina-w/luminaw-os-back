import { useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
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
import { RecordCards, type FieldSpec } from '../components/platform/RecordCards';
import { Moves, choices, useDates, useProductChoices } from '../components/platform/shared';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { apiMessage } from '../lib/work';
import type {
  AICostReport,
  AutonomyAgent,
  AutonomyScorecards,
  Eligibility,
  ModelRouteRecord,
  PromotionRecord,
  ReviewableRun,
  Scorecard,
  WorkflowOverview,
} from '../types/api';
import { useFetch } from './HubPages';

const PROMOTION_TONES: Record<PromotionRecord['status'], StatusTone> = {
  requested: 'warning',
  approved: 'success',
  rejected: 'neutral',
  reverted: 'danger',
};

function share(value: number | null) {
  return value === null ? null : `${Math.round(value * 1000) / 10}%`;
}

function useText() {
  const { t } = useLanguage();
  const a = t.phase6;
  const none = t.phase5.marketing.notApplicable;
  return {
    a,
    none,
    check(row: Eligibility['checks'][number]) {
      const format = (value: number | string | null) =>
        typeof value === 'number' && value <= 1 && row.key.includes('success')
          ? share(value)
          : typeof value === 'number' && row.key === 'max_correction'
            ? share(value)
            : value === null
              ? none
              : String(value);
      return a.checkValue
        .replace('{actual}', format(row.actual) ?? none)
        .replace('{required}', format(row.required) ?? none);
    },
  };
}

function ScorecardRows({ card }: { card: Scorecard }) {
  const { a, none } = useText();
  return (
    <>
      <Row label={a.runs}>
        <Text variant="body-sm">{`${card.runs} · ${a.success} ${share(card.success_rate) ?? none}`}</Text>
      </Row>
      <Row label={a.cost}>
        <Text variant="body-sm">{`${card.cost_usd} USD · ${a.costPerOutcome}: ${card.cost_per_outcome_usd ?? none}`}</Text>
      </Row>
      <Row label={a.reviews}>
        <Text variant="body-sm">
          {`${card.reviews} · ${a.averageScore} ${card.average_score ?? none} · ${a.corrections} ${share(card.correction_rate) ?? none}`}
        </Text>
      </Row>
      {card.interventions > 0 && (
        <Row label={a.interventions}>
          <Text variant="body-sm">{String(card.interventions)}</Text>
        </Row>
      )}
    </>
  );
}

function AgentCard({
  agent,
  levels,
  reload,
}: {
  agent: AutonomyAgent;
  levels: readonly string[];
  reload: () => void;
}) {
  const { a, check } = useText();
  const next = agent.next_level;
  return (
    <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
        <Heading level={2} variant="heading-xs">
          {agent.name}
        </Heading>
        <div className="flex flex-wrap gap-(--w-space-2)">
          {agent.paused && <StatusBadge tone="neutral">{a.paused}</StatusBadge>}
          <Badge>
            {levels[agent.autonomy_level] ??
              a.level.replace('{level}', String(agent.autonomy_level))}
          </Badge>
        </div>
      </div>
      <Text variant="caption" tone="secondary">
        {agent.budget_per_month_usd || agent.daily_run_limit
          ? a.limits
              .replace('{budget}', agent.budget_per_month_usd ?? '-')
              .replace(
                '{runs}',
                agent.daily_run_limit === null ? '-' : String(agent.daily_run_limit),
              )
          : a.noLimits}
      </Text>
      <ScorecardRows card={agent.scorecard} />
      {next ? (
        <div className="grid gap-(--w-space-1)">
          <div className="flex flex-wrap items-center gap-(--w-space-2)">
            <Text variant="label-md">
              {a.nextLevel.replace('{level}', levels[next.level] ?? String(next.level))}
            </Text>
            <StatusBadge tone={next.eligible ? 'success' : 'warning'}>
              {next.eligible ? a.eligible : a.notEligible}
            </StatusBadge>
          </div>
          {next.checks.map((row) => (
            <Row key={row.key} label={a.checks[row.key] ?? row.key}>
              <StatusBadge tone={row.ok ? 'success' : 'warning'}>{check(row)}</StatusBadge>
            </Row>
          ))}
        </div>
      ) : (
        agent.autonomy_level < 2 && (
          <Text variant="caption" tone="secondary">
            {a.topLevel}
          </Text>
        )
      )}
      {agent.open_promotion && <Notice tone="info">{a.waiting}</Notice>}
      <Moves
        onDone={reload}
        moves={[
          ...(next && !agent.open_promotion
            ? [
                {
                  key: 'promote',
                  label: a.requestPromotion,
                  url: '/api/v1/autonomy/promotions/',
                  icon: 'arrow-up' as const,
                  primary: next.eligible,
                  body: { agent: agent.id, to_level: next.level },
                  fields: [
                    {
                      name: 'justification',
                      label: a.justification,
                      kind: 'textarea' as const,
                      required: true,
                    },
                    {
                      name: 'budget_per_month_usd',
                      label: a.budgetMonth,
                      kind: 'number' as const,
                      required: true,
                    },
                    {
                      name: 'daily_run_limit',
                      label: a.dailyLimit,
                      kind: 'number' as const,
                      numeric: true,
                      required: true,
                    },
                    { name: 'budget_per_run_usd', label: a.budgetRun, kind: 'number' as const },
                    { name: 'expires_on', label: a.expiresOn, kind: 'date' as const },
                  ],
                  initial: {
                    budget_per_month_usd: agent.budget_per_month_usd ?? '',
                    daily_run_limit:
                      agent.daily_run_limit === null ? '' : String(agent.daily_run_limit),
                  },
                },
              ]
            : []),
          ...(agent.autonomy_level >= 3
            ? [
                {
                  key: 'lower',
                  label: a.lower,
                  url: `/api/v1/autonomy/agents/${agent.id}/lower/`,
                  icon: 'arrow-down' as const,
                  fields: [{ name: 'reason', label: a.lowerReason, required: true, max: 300 }],
                },
              ]
            : []),
        ]}
      />
    </Card>
  );
}

/** Every agent's record against the rules of its next level, with promotion and lowering. */
export function AutonomyPage() {
  const { t } = useLanguage();
  const a = t.phase6;
  const { data, loading, failed, reload } = useFetch<AutonomyScorecards>(
    '/api/v1/autonomy/scorecards/',
  );
  if (loading && !data) return <LoadingPage />;
  if (failed || !data) return <Notice tone="danger">{t.work.loadError}</Notice>;
  return (
    <div className="grid gap-(--w-space-4)">
      <Text variant="body-sm" tone="secondary">
        {a.window.replace('{days}', String(data.days))}
      </Text>
      {data.agents.length === 0 ? (
        <EmptyState title={a.noAgents} />
      ) : (
        <div className="grid gap-(--w-space-4) lg:grid-cols-2">
          {data.agents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              levels={t.agents.autonomyLevels}
              reload={reload}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function RunReviewsPage() {
  const { t } = useLanguage();
  const a = t.phase6;
  const dates = useDates();
  return (
    <RecordCards<ReviewableRun>
      url="/api/v1/autonomy/runs/"
      emptyText={a.noRuns}
      render={(run, reload) => ({
        title: run.title || run.action || `#${run.id}`,
        badge: run.review ? (
          <Badge>
            {a.reviewed
              .replace('{score}', String(run.review.score))
              .replace('{outcome}', a.outcomes[run.review.outcome])}
          </Badge>
        ) : (
          <StatusBadge tone={run.status === 'succeeded' ? 'success' : 'danger'}>
            {t.work.runStatuses[run.status] ?? run.status}
          </StatusBadge>
        ),
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {[run.agent_name, run.model, `${run.cost_usd} USD`, dates.when(run.started_at)]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {run.error && <Notice tone="danger">{run.error}</Notice>}
            {run.review?.note && <Text variant="body-sm">{run.review.note}</Text>}
            <Moves
              onDone={reload}
              moves={[
                {
                  key: 'review',
                  label: a.review,
                  url: `/api/v1/autonomy/runs/${run.id}/review/`,
                  icon: 'check',
                  primary: !run.review,
                  fields: [
                    {
                      name: 'score',
                      label: a.score,
                      kind: 'select',
                      numeric: true,
                      required: true,
                      options: ['5', '4', '3', '2', '1'].map((value) => ({ value, label: value })),
                    },
                    {
                      name: 'outcome',
                      label: a.outcome,
                      kind: 'select',
                      required: true,
                      options: choices(a.outcomes),
                    },
                    { name: 'note', label: a.note, kind: 'textarea' },
                  ],
                  initial: run.review
                    ? {
                        score: String(run.review.score),
                        outcome: run.review.outcome,
                        note: run.review.note,
                      }
                    : { score: '5', outcome: 'accepted' },
                },
              ]}
            />
          </>
        ),
      })}
    />
  );
}

export function PromotionsPage() {
  const { t } = useLanguage();
  const a = t.phase6;
  const dates = useDates();
  const levels = t.agents.autonomyLevels;
  return (
    <RecordCards<PromotionRecord>
      url="/api/v1/autonomy/promotions/"
      emptyText={a.noPromotions}
      render={(promotion, reload) => ({
        title: promotion.agent_name,
        badge: (
          <StatusBadge tone={PROMOTION_TONES[promotion.status]}>
            {a.promotionStatus[promotion.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <Text variant="label-md">
              {a.fromTo
                .replace('{from}', levels[promotion.from_level] ?? String(promotion.from_level))
                .replace('{to}', levels[promotion.to_level] ?? String(promotion.to_level))}
            </Text>
            <Text variant="caption" tone="secondary">
              {[
                a.limits
                  .replace('{budget}', promotion.budget_per_month_usd)
                  .replace('{runs}', String(promotion.daily_run_limit)),
                promotion.expires_on && a.until.replace('{date}', dates.day(promotion.expires_on)),
                promotion.requested_by_name,
                dates.day(promotion.created_at),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <Text variant="body-sm">{promotion.justification}</Text>
            {promotion.evidence.eligible !== undefined && (
              <Badge>{promotion.evidence.eligible ? a.evidenceEligible : a.evidenceNot}</Badge>
            )}
            {promotion.override_reason && (
              <Text variant="body-sm">
                {a.approvedOverride.replace('{reason}', promotion.override_reason)}
              </Text>
            )}
            {promotion.revert_reason && (
              <Notice tone="warning">
                {a.reverted.replace('{reason}', promotion.revert_reason)}
              </Notice>
            )}
            {promotion.status === 'requested' && (
              <Moves
                onDone={reload}
                moves={[
                  {
                    key: 'approve',
                    label: a.approve,
                    url: `/api/v1/autonomy/promotions/${promotion.id}/approve/`,
                    primary: true,
                    fields: [
                      {
                        name: 'override_reason',
                        label: a.overrideReason,
                        kind: 'textarea',
                        helper: a.overrideHelp,
                      },
                      { name: 'note', label: a.decisionNote, kind: 'textarea' },
                    ],
                  },
                  {
                    key: 'reject',
                    label: a.reject,
                    url: `/api/v1/autonomy/promotions/${promotion.id}/reject/`,
                    icon: 'x',
                    fields: [{ name: 'note', label: a.decisionNote, kind: 'textarea' }],
                  },
                ]}
              />
            )}
          </>
        ),
      })}
    />
  );
}

function CompanyBudget({ value, onSaved }: { value: string | null; onSaved: () => void }) {
  const { t } = useLanguage();
  const a = t.phase6;
  const [budget, setBudget] = useState(value ?? '');
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await apiRequest('/api/v1/settings/company/', {
        method: 'PATCH',
        body: JSON.stringify({ ai_budget_per_month_usd: budget || null }),
      });
      setMessage({ tone: 'success', text: a.budgetSaved });
      onSaved();
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.saveError) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-(--w-space-2)" onSubmit={save}>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <div className="flex flex-wrap items-end gap-(--w-space-3)">
        <Field label={a.companyBudget} helper={a.budgetHelp}>
          {(control) => (
            <Input
              {...control}
              type="number"
              min={0}
              step="0.01"
              name="ai_budget_per_month_usd"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
            />
          )}
        </Field>
        <Button
          type="submit"
          variant="secondary"
          icon="check"
          loading={saving}
          loadingLabel={t.work.saving}
        >
          {a.saveBudget}
        </Button>
      </div>
    </form>
  );
}

/** The month's AI spend, cache savings, budgets, cheaper-model suggestions and the model of each action. */
export function AICostsPage() {
  const { t } = useLanguage();
  const a = t.phase6;
  const [month, setMonth] = useState('');
  const [shown, setShown] = useState('');
  const [revision, setRevision] = useState(0);
  const report = useFetch<AICostReport>(`/api/v1/autonomy/costs/?month=${shown}&r=${revision}`);
  const refresh = () => setRevision((previous) => previous + 1);
  const data = report.data;
  const routeFields: FieldSpec[] = [
    { name: 'action', label: a.action, required: true, max: 60 },
    {
      name: 'model',
      label: a.model,
      kind: 'select',
      required: true,
      options: (data?.models ?? []).map((value) => ({ value, label: value })),
    },
    { name: 'note', label: a.note, max: 300 },
  ];

  return (
    <div className="grid gap-(--w-space-6)">
      <form
        className="flex flex-wrap items-end gap-(--w-space-3)"
        onSubmit={(event) => {
          event.preventDefault();
          setShown(month);
        }}
      >
        <Field label={a.month}>
          {(control) => (
            <Input
              {...control}
              type="month"
              name="month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            />
          )}
        </Field>
        <Button type="submit" variant="secondary" icon="check">
          {a.apply}
        </Button>
      </form>
      {report.failed ? (
        <Notice tone="danger">{t.work.loadError}</Notice>
      ) : !data ? (
        <LoadingPage />
      ) : (
        <>
          <div className="grid gap-(--w-space-4) sm:grid-cols-2">
            <Stat
              label={a.spend}
              value={`${data.spend_usd} USD`}
              note={
                data.budget_usd
                  ? a.ofBudget
                      .replace('{share}', share(data.budget_share) ?? '')
                      .replace('{budget}', data.budget_usd)
                  : a.noBudget
              }
            />
            <Stat
              label={a.cacheSaving}
              value={`${data.cache_saving_usd} USD`}
              note={a.cacheTokens.replace('{tokens}', String(data.cache_read_tokens))}
            />
          </div>
          <CompanyBudget
            key={data.budget_usd ?? 'none'}
            value={data.budget_usd}
            onSaved={refresh}
          />
          <div className="grid gap-(--w-space-4) lg:grid-cols-3">
            {(
              [
                [
                  a.byAgent,
                  data.agents.map(
                    (row) => [row.name, row.spend_usd, row.runs, row.budget_share] as const,
                  ),
                ],
                [
                  a.byAction,
                  data.by_action.map((row) => [row.action, row.spend_usd, row.runs, null] as const),
                ],
                [
                  a.byModel,
                  data.by_model.map((row) => [row.model, row.spend_usd, row.runs, null] as const),
                ],
              ] as const
            ).map(([title, rows]) => (
              <Card key={title} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
                <Heading level={2} variant="heading-xs">
                  {title}
                </Heading>
                {rows.length === 0 ? (
                  <Text variant="body-sm" tone="secondary">
                    {a.noSpend}
                  </Text>
                ) : (
                  rows.map(([label, spend, runs, part]) => (
                    <Row key={label} label={label}>
                      <Text variant="body-sm">
                        {[`${spend} USD`, a.runsCount.replace('{count}', String(runs)), share(part)]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </Row>
                  ))
                )}
              </Card>
            ))}
          </div>
          <section className="grid gap-(--w-space-3)">
            <Heading level={2} variant="heading-sm">
              {a.suggestions}
            </Heading>
            {data.suggestions.length === 0 ? (
              <Text variant="body-sm" tone="secondary">
                {a.noSuggestions}
              </Text>
            ) : (
              data.suggestions.map((row) => (
                <Card
                  key={`${row.action}-${row.model}`}
                  className="grid gap-(--w-space-2) wrap-anywhere"
                >
                  <Text variant="label-md">{row.action}</Text>
                  <Text variant="body-sm">
                    {a.suggestionText
                      .replace('{runs}', String(row.runs))
                      .replace('{success}', share(row.success_rate) ?? '')
                      .replace('{model}', row.model)
                      .replace('{suggested}', row.suggested_model)
                      .replace('{saving}', row.estimated_saving_usd)}
                  </Text>
                  <Moves
                    onDone={refresh}
                    moves={[
                      {
                        key: 'use',
                        label: a.useModel.replace('{model}', row.suggested_model),
                        url: '/api/v1/autonomy/model-routes/',
                        icon: 'arrow-down',
                        body: { action: row.action, model: row.suggested_model, enabled: true },
                      },
                    ]}
                  />
                </Card>
              ))
            )}
          </section>
          <section className="grid gap-(--w-space-3)">
            <Heading level={2} variant="heading-sm">
              {a.routes}
            </Heading>
            <RecordCards<ModelRouteRecord>
              url="/api/v1/autonomy/model-routes/"
              createUrl="/api/v1/autonomy/model-routes/"
              createLabel={a.addRoute}
              revision={revision}
              fields={routeFields}
              onCreated={refresh}
              emptyText={a.noRoutes}
              render={(route, reload) => ({
                title: route.action,
                badge: (
                  <StatusBadge tone={route.enabled ? 'success' : 'neutral'}>
                    {route.enabled ? a.enabled : a.disabled}
                  </StatusBadge>
                ),
                body: (
                  <>
                    <Text variant="body-sm">{route.model}</Text>
                    {route.note && (
                      <Text variant="caption" tone="secondary">
                        {route.note}
                      </Text>
                    )}
                    <Moves
                      onDone={() => {
                        reload();
                        refresh();
                      }}
                      moves={[
                        {
                          key: 'toggle',
                          label: route.enabled ? a.disable : a.enable,
                          url: `/api/v1/autonomy/model-routes/${route.id}/`,
                          method: 'PATCH',
                          icon: route.enabled ? 'x' : 'check',
                          body: { enabled: !route.enabled },
                        },
                      ]}
                    />
                  </>
                ),
              })}
            />
          </section>
        </>
      )}
    </div>
  );
}

/** Start a cross-department workflow and follow each of its steps. */
export function WorkflowsPage() {
  const { t } = useLanguage();
  const a = t.phase6;
  const dates = useDates();
  const products = useProductChoices(t.phase5.none);
  const { data, loading, failed, reload } = useFetch<WorkflowOverview>(
    '/api/v1/autonomy/workflows/',
  );
  if (loading && !data) return <LoadingPage />;
  if (failed || !data) return <Notice tone="danger">{t.work.loadError}</Notice>;
  return (
    <div className="grid gap-(--w-space-6)">
      <div className="grid gap-(--w-space-4) lg:grid-cols-3">
        {data.catalog.map((workflow) => (
          <Card key={workflow.key} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
            <Heading level={2} variant="heading-xs">
              {workflow.label}
            </Heading>
            <Text variant="body-sm" tone="secondary">
              {workflow.description}
            </Text>
            <Moves
              onDone={reload}
              moves={[
                {
                  key: `start-${workflow.key}`,
                  label: a.start,
                  url: '/api/v1/autonomy/workflows/',
                  icon: 'paper-plane-tilt',
                  primary: true,
                  body: { template: workflow.key },
                  fields: Object.entries(workflow.inputs).map(([name, spec]) =>
                    spec.type === 'product'
                      ? {
                          name: `inputs.${name}`,
                          label: spec.label,
                          kind: 'select' as const,
                          options: products,
                          required: spec.required,
                        }
                      : {
                          name: `inputs.${name}`,
                          label: spec.label,
                          kind:
                            spec.type === 'text'
                              ? ('textarea' as const)
                              : spec.type === 'int'
                                ? ('number' as const)
                                : undefined,
                          required: spec.required,
                        },
                  ),
                },
              ]}
            />
          </Card>
        ))}
      </div>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {a.workflows}
        </Heading>
        {data.runs.length === 0 ? (
          <EmptyState title={a.noWorkflowRuns} />
        ) : (
          <div className="grid gap-(--w-space-4) lg:grid-cols-2">
            {data.runs.map((run) => (
              <Card key={run.id} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
                <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                  <Heading level={3} variant="heading-xs">
                    {run.title}
                  </Heading>
                  <StatusBadge
                    tone={
                      run.status === 'done'
                        ? 'success'
                        : run.status === 'running'
                          ? 'info'
                          : 'neutral'
                    }
                  >
                    {t.work.objectiveStatuses[run.status] ?? run.status}
                  </StatusBadge>
                </div>
                <Text variant="caption" tone="secondary">
                  {[
                    run.label,
                    run.product,
                    run.started_by && a.startedBy.replace('{name}', run.started_by),
                    dates.when(run.created_at),
                    a.progress
                      .replace('{done}', String(run.done))
                      .replace('{total}', String(run.total)),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                {run.steps.map((step) => (
                  <Row
                    key={step.task}
                    label={t.work.departments[step.department] ?? step.department}
                  >
                    <Text variant="body-sm">
                      {`${step.title} · ${t.work.statuses[step.status] ?? step.status} · ${step.automated ? a.queue : (step.assignee ?? a.person)}`}
                    </Text>
                  </Row>
                ))}
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
