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
  StatusDot,
  Text,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { RunDetailDialog } from '../components/work/RunDetailDialog';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { RUN_TONES, apiMessage } from '../lib/work';
import type { CompanyProfile, ExecutiveSummary, OfficeOverview } from '../types/api';
import { ApprovalsPage } from './ApprovalsPage';

const REFRESH_MS = 15000;

/** Polls the office endpoint so the page stays live without reloading. */
function useOffice() {
  const [data, setData] = useState<OfficeOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<OfficeOverview>('/api/v1/office/', { signal: request.signal })
      .then((body) => {
        if (request.signal.aborted) return;
        setData(body);
        setFailed(false);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      });
    const timer = window.setTimeout(() => setRevision((previous) => previous + 1), REFRESH_MS);
    return () => {
      request.abort();
      window.clearTimeout(timer);
    };
  }, [revision]);

  return { data, failed, reload: () => setRevision((previous) => previous + 1) };
}

/** Counters, what runs now, the live feed and the approval center. */
export function OfficeLivePage() {
  const { locale, t } = useLanguage();
  const o = t.office;
  const numbers = new Intl.NumberFormat(locale);
  const times = new Intl.DateTimeFormat(locale, { timeStyle: 'medium' });
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' });
  const { data, failed, reload } = useOffice();
  const [openRun, setOpenRun] = useState<number | null>(null);

  if (!data) return failed ? <Notice tone="danger">{o.loadError}</Notice> : <LoadingPage />;

  const counters = [
    { label: o.activeAgents, value: data.counters.active_agents },
    { label: o.tasksInProgress, value: data.counters.tasks_in_progress },
    { label: o.completedToday, value: data.counters.completed_today },
    { label: o.pendingApprovals, value: data.counters.pending_approvals },
  ];

  return (
    <div className="grid gap-(--w-space-6)">
      {data.agents_paused && <Notice tone="warning">{t.agents.allPaused}</Notice>}
      {failed && <Notice tone="danger">{o.loadError}</Notice>}
      <div className="grid gap-(--w-space-4) sm:grid-cols-2 xl:grid-cols-4">
        {counters.map((counter) => (
          <Card as="div" key={counter.label}>
            <Stat label={counter.label} value={numbers.format(counter.value)} />
          </Card>
        ))}
      </div>
      <Text variant="caption" tone="secondary">
        {o.updated.replace('{date}', times.format(new Date(data.generated_at)))}
      </Text>
      <RunDetailDialog runId={openRun} onClose={() => setOpenRun(null)} onChanged={reload} />
      <div className="grid gap-(--w-space-6) xl:grid-cols-3">
        <div className="grid content-start gap-(--w-space-6) xl:col-span-2">
          <Card as="section" className="grid gap-(--w-space-3)">
            <Heading level={2} variant="heading-xs">
              {o.activeRuns}
            </Heading>
            {data.active_runs.length === 0 ? (
              <Text tone="secondary">{o.noActiveRuns}</Text>
            ) : (
              <ul>
                {data.active_runs.map((run) => (
                  <li key={run.id}>
                    <Row
                      label={`${run.agent_name ?? t.agents.sources[run.source]}: ${run.task_title}`}
                      className="flex-wrap wrap-anywhere"
                      actions={
                        <Button
                          type="button"
                          size="compact"
                          variant="secondary"
                          icon="arrow-square-out"
                          onClick={() => setOpenRun(run.id)}
                          aria-label={`${t.work.seeTask} ${run.task_title}`}
                        >
                          {t.work.seeTask}
                        </Button>
                      }
                    >
                      <StatusBadge tone={RUN_TONES[run.status]}>
                        {t.work.runStatuses[run.status]}
                      </StatusBadge>
                    </Row>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card as="section" className="grid gap-(--w-space-3)">
            <Heading level={2} variant="heading-xs">
              {o.feed}
            </Heading>
            {data.feed.length === 0 ? (
              <Text tone="secondary">{o.feedEmpty}</Text>
            ) : (
              <ul>
                {data.feed.map((item) => (
                  <li key={item.id}>
                    <Row
                      label={dates.format(new Date(item.at))}
                      className="flex-wrap wrap-anywhere"
                    >
                      <Text variant="body-sm">
                        {[
                          t.work.events[item.name] ??
                            (item.kind === 'run'
                              ? `${t.work.runs}: ${t.work.runStatuses[item.name.replace('run.', '')] ?? item.name}`
                              : item.name),
                          typeof item.payload.title === 'string' ? item.payload.title : null,
                          item.actor,
                          item.product,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </Row>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <Card as="section" className="grid content-start gap-(--w-space-3)">
          <Heading level={2} variant="heading-xs">
            {o.approvals}
          </Heading>
          <ApprovalsPage view="pending" />
        </Card>
      </div>
    </div>
  );
}

/** The eight departments with their agents, people and work. */
export function DepartmentsPage() {
  const { t } = useLanguage();
  const o = t.office;
  const { data, failed } = useOffice();

  if (!data) return failed ? <Notice tone="danger">{o.loadError}</Notice> : <LoadingPage />;

  return (
    <div className="grid gap-(--w-space-4) md:grid-cols-2 xl:grid-cols-4">
      {data.departments.map((department) => (
        <Card
          key={department.key}
          as="section"
          className="grid content-start gap-(--w-space-3) wrap-anywhere"
        >
          <Heading level={2} variant="heading-xs">
            {t.work.departments[department.key] ?? department.label}
          </Heading>
          <div className="flex flex-wrap gap-(--w-space-2)">
            <Badge>{o.inProgress.replace('{count}', String(department.tasks_in_progress))}</Badge>
            <Badge>{o.openTasks.replace('{count}', String(department.tasks_open))}</Badge>
            <Badge>{o.doneToday.replace('{count}', String(department.completed_today))}</Badge>
          </div>
          <Text variant="label-md">{o.agents}</Text>
          {department.agents.length === 0 ? (
            <Text variant="caption" tone="secondary">
              {o.noMembers}
            </Text>
          ) : (
            <ul className="grid gap-(--w-space-1)">
              {department.agents.map((agent) => (
                <li key={agent.id} className="flex items-center gap-(--w-space-2)">
                  <StatusDot
                    tone={agent.paused ? 'warning' : agent.working ? 'success' : 'neutral'}
                  />
                  <Text variant="body-sm">
                    {`${agent.name} · ${agent.paused ? t.agents.paused : agent.working ? o.working : o.idle}`}
                  </Text>
                </li>
              ))}
            </ul>
          )}
          <Text variant="label-md">{o.people}</Text>
          {department.people.length === 0 ? (
            <Text variant="caption" tone="secondary">
              {o.noMembers}
            </Text>
          ) : (
            <ul className="grid gap-(--w-space-1)">
              {department.people.map((person) => (
                <li key={person.id}>
                  <Text variant="body-sm">{person.name}</Text>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}
    </div>
  );
}

/** Products, active work, alerts and decisions waiting, for the owner and read-only users. */
export function ExecutiveSummaryPanel() {
  const { locale, t } = useLanguage();
  const o = t.office;
  const numbers = new Intl.NumberFormat(locale);
  const [data, setData] = useState<ExecutiveSummary | null>(null);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<ExecutiveSummary>('/api/v1/office/executive/', { signal: request.signal })
      .then((body) => {
        if (!request.signal.aborted) setData(body);
      })
      .catch(() => undefined);
    return () => request.abort();
  }, []);

  if (!data?.products || !data.work || !data.decisions) return null;
  const sum = (values: Partial<Record<string, number>> | undefined) =>
    Object.values(values ?? {}).reduce<number>((total, value) => total + (value ?? 0), 0);
  const tiles = [
    { label: o.activeProducts, value: data.products.active },
    { label: o.objectivesRunning, value: data.work.objectives_running },
    { label: o.openTasksLabel, value: data.work.tasks_open },
    { label: o.failedTasks, value: data.work.tasks_failed },
    { label: o.securityAlerts, value: sum(data.alerts.security) },
    { label: o.operationsAlerts, value: sum(data.alerts.operations) },
    { label: o.pendingApprovals, value: data.decisions.approvals },
    { label: o.plansToApprove, value: data.decisions.plans },
  ];

  return (
    <section className="grid gap-(--w-space-3)" aria-label={o.executive}>
      <Heading level={2} variant="heading-sm">
        {o.executive}
      </Heading>
      <div className="grid gap-(--w-space-4) sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile) => (
          <Card as="div" key={tile.label}>
            <Stat label={tile.label} value={numbers.format(tile.value)} />
          </Card>
        ))}
      </div>
    </section>
  );
}

const COMPANY_FIELDS = [
  ['name', 'name', 120],
  ['legal_name', 'legalName', 200],
  ['tax_id', 'taxId', 40],
  ['country', 'country', 2],
  ['default_currency', 'currency', 3],
  ['website', 'website', 200],
] as const;

/** Settings, Company tab: the basic company profile. */
export function CompanySettingsPage() {
  const { t } = useLanguage();
  const c = t.office.company;
  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  useEffect(() => {
    apiRequest<CompanyProfile>('/api/v1/settings/company/')
      .then(setCompany)
      .catch(() => setFailed(true));
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!company || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      setCompany(
        await apiRequest<CompanyProfile>('/api/v1/settings/company/', {
          method: 'PUT',
          body: JSON.stringify(company),
        }),
      );
      setMessage({ tone: 'success', text: c.saved });
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.saveError) });
    } finally {
      setSaving(false);
    }
  }

  if (failed) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (!company) return <LoadingPage />;

  return (
    <Card as="section">
      <form className="w-form-layout" onSubmit={save}>
        <div className="w-form-layout__fields">
          {message && <Notice tone={message.tone}>{message.text}</Notice>}
          {COMPANY_FIELDS.map(([field, label, max]) => (
            <Field key={field} label={c[label]}>
              {(control) => (
                <Input
                  {...control}
                  name={field}
                  type={field === 'website' ? 'url' : 'text'}
                  maxLength={max}
                  value={company[field]}
                  onChange={(event) => setCompany({ ...company, [field]: event.target.value })}
                />
              )}
            </Field>
          ))}
        </div>
        <div className="flex justify-end">
          <Button type="submit" icon="check" loading={saving} loadingLabel={t.work.saving}>
            {t.common.save}
          </Button>
        </div>
      </form>
    </Card>
  );
}
