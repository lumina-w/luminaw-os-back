import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Code,
  Dialog,
  EmptyState,
  Field,
  Heading,
  Input,
  Notice,
  Select,
  StatusBadge,
  Text,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { RunDetailDialog } from '../components/work/RunDetailDialog';
import { TaskDetailDialog } from '../components/work/TaskDetailDialog';
import {
  TaskFields,
  emptyTaskFields,
  paramsComplete,
  type TaskFieldsValue,
} from '../components/work/TaskFields';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { RUN_TONES, apiMessage, useWorkOptions } from '../lib/work';
import type { BusEvent, Run, Schedule, Trigger } from '../types/api';

function useList<T>(url: string) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<T[]>(url, { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setItems(data);
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadFailed(true);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [url, revision]);

  return {
    items,
    loading,
    loadFailed,
    reload: () => {
      setLoading(true);
      setLoadFailed(false);
      setRevision((previous) => previous + 1);
    },
  };
}

function ListState({
  loading,
  loadFailed,
  empty,
  emptyText,
  children,
}: {
  loading: boolean;
  loadFailed: boolean;
  empty: boolean;
  emptyText: string;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  if (loading) return <LoadingPage />;
  if (loadFailed) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (empty) return <EmptyState title={emptyText} />;
  return <>{children}</>;
}

const toTemplate = (fields: TaskFieldsValue) => ({
  task_title: fields.title.trim(),
  task_description: fields.description,
  department: fields.department,
  product: fields.product,
  assignee: fields.action ? null : fields.assignee,
  priority: fields.priority,
  action: fields.action,
  params: fields.params,
});

/** Create form shared by schedules and triggers: their own fields, then the task they create. */
function TemplateDialog({
  open,
  title,
  onClose,
  onSubmit,
  ready,
  error,
  saving,
  children,
  fields,
  onFieldsChange,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  ready: boolean;
  error: string | null;
  saving: boolean;
  children: ReactNode;
  fields: TaskFieldsValue;
  onFieldsChange: (next: TaskFieldsValue) => void;
}) {
  const { t } = useLanguage();
  const { catalog, products } = useWorkOptions();
  const complete = ready && fields.title.trim() !== '' && paramsComplete(fields, catalog);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (complete && !saving) onSubmit();
  }

  return (
    <Dialog
      className="m-auto"
      open={open}
      title={
        <Text as="span" variant="heading-sm">
          {title}
        </Text>
      }
      onClose={onClose}
    >
      <form className="w-form-layout mt-(--w-space-4)" onSubmit={submit}>
        <div className="w-form-layout__fields">
          {error && <Notice tone="danger">{error}</Notice>}
          {children}
          <Heading level={3} variant="heading-xs">
            {t.work.taskTemplate}
          </Heading>
          <TaskFields
            value={fields}
            onChange={onFieldsChange}
            catalog={catalog}
            products={products}
          />
        </div>
        <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
          <Button type="button" variant="secondary" icon="x" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button
            type="submit"
            icon="check"
            disabled={!complete}
            disabledReason={t.common.completeFields}
            loading={saving}
            loadingLabel={t.work.saving}
          >
            {t.common.create}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function SchedulesPage() {
  const { locale, t } = useLanguage();
  const w = t.work;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const { items, loading, loadFailed, reload } = useList<Schedule>('/api/v1/schedules/');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [cron, setCron] = useState('');
  const [fields, setFields] = useState<TaskFieldsValue>(emptyTaskFields);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [openTask, setOpenTask] = useState<number | null>(null);

  async function create() {
    setSaving(true);
    setError(null);
    try {
      await apiRequest<Schedule>('/api/v1/schedules/', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), cron: cron.trim(), ...toTemplate(fields) }),
      });
      setOpen(false);
      reload();
    } catch (err) {
      setError(apiMessage(err, w.saveError));
    } finally {
      setSaving(false);
    }
  }

  async function act(schedule: Schedule, change: 'pause' | 'resume' | 'run') {
    setActionError(null);
    try {
      if (change === 'run') {
        const task = await apiRequest<{ id: number }>(`/api/v1/schedules/${schedule.id}/run/`, {
          method: 'POST',
          body: '{}',
        });
        setOpenTask(task.id);
      } else {
        await apiRequest<Schedule>(`/api/v1/schedules/${schedule.id}/`, {
          method: 'PATCH',
          body: JSON.stringify({ enabled: change === 'resume' }),
        });
      }
      reload();
    } catch (err) {
      setActionError(apiMessage(err, w.actionError));
    }
  }

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap justify-end">
        <Button
          type="button"
          variant="secondary"
          icon="plus"
          onClick={() => {
            setName('');
            setCron('');
            setFields(emptyTaskFields);
            setError(null);
            setOpen(true);
          }}
        >
          {w.newSchedule}
        </Button>
      </div>
      {actionError && <Notice tone="danger">{actionError}</Notice>}
      <TemplateDialog
        open={open}
        title={w.newSchedule}
        onClose={() => setOpen(false)}
        onSubmit={() => void create()}
        ready={name.trim() !== '' && cron.trim() !== ''}
        error={error}
        saving={saving}
        fields={fields}
        onFieldsChange={setFields}
      >
        <Field label={w.name} required>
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
        <Field label={w.cron} helper={w.cronHelp} required>
          {(control) => (
            <Input
              {...control}
              name="cron"
              maxLength={100}
              value={cron}
              onChange={(event) => setCron(event.target.value)}
            />
          )}
        </Field>
      </TemplateDialog>
      <TaskDetailDialog taskId={openTask} onClose={() => setOpenTask(null)} onChanged={reload} />
      <ListState
        loading={loading}
        loadFailed={loadFailed}
        empty={items.length === 0}
        emptyText={w.emptySchedules}
      >
        <div className="grid gap-(--w-space-4) lg:grid-cols-2">
          {items.map((schedule) => (
            <Card key={schedule.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  {schedule.name}
                </Heading>
                <StatusBadge tone={schedule.enabled ? 'success' : 'neutral'}>
                  {schedule.enabled ? t.common.active : t.common.paused}
                </StatusBadge>
              </div>
              <Text variant="body-sm">
                <Code>{schedule.cron}</Code>
              </Text>
              <Text variant="body-sm">{schedule.task_title}</Text>
              <div className="flex flex-wrap gap-(--w-space-2)">
                {schedule.action && <Badge>{w.actions[schedule.action] ?? schedule.action}</Badge>}
                {schedule.assignee_name && <Badge>{schedule.assignee_name}</Badge>}
                {schedule.product_name && <Badge>{schedule.product_name}</Badge>}
              </div>
              <Text variant="caption" tone="secondary">
                {[
                  schedule.next_run_at &&
                    w.nextRun.replace('{date}', dates.format(new Date(schedule.next_run_at))),
                  schedule.last_run_at
                    ? w.lastRun.replace('{date}', dates.format(new Date(schedule.last_run_at)))
                    : w.never,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <div className="flex flex-wrap gap-(--w-space-2)">
                <Button
                  type="button"
                  size="compact"
                  variant="secondary"
                  icon={schedule.enabled ? 'clock' : 'arrow-right'}
                  onClick={() => void act(schedule, schedule.enabled ? 'pause' : 'resume')}
                >
                  {schedule.enabled ? w.pause : w.resume}
                </Button>
                <Button
                  type="button"
                  size="compact"
                  variant="secondary"
                  icon="paper-plane-tilt"
                  onClick={() => void act(schedule, 'run')}
                  aria-label={`${w.runNow} ${schedule.name}`}
                >
                  {w.runNow}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </ListState>
    </div>
  );
}

export function TriggersPage() {
  const { locale, t } = useLanguage();
  const w = t.work;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const { catalog, products } = useWorkOptions();
  const { items, loading, loadFailed, reload } = useList<Trigger>('/api/v1/triggers/');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [eventName, setEventName] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [fields, setFields] = useState<TaskFieldsValue>(emptyTaskFields);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function create() {
    setSaving(true);
    setError(null);
    try {
      await apiRequest<Trigger>('/api/v1/triggers/', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          event_name: eventName,
          product_filter: productFilter ? Number(productFilter) : null,
          ...toTemplate(fields),
        }),
      });
      setOpen(false);
      reload();
    } catch (err) {
      setError(apiMessage(err, w.saveError));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(trigger: Trigger, enabled: boolean) {
    setActionError(null);
    try {
      await apiRequest<Trigger>(`/api/v1/triggers/${trigger.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      });
      reload();
    } catch (err) {
      setActionError(apiMessage(err, w.actionError));
    }
  }

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap justify-end">
        <Button
          type="button"
          variant="secondary"
          icon="plus"
          onClick={() => {
            setName('');
            setEventName('');
            setProductFilter('');
            setFields(emptyTaskFields);
            setError(null);
            setOpen(true);
          }}
        >
          {w.newTrigger}
        </Button>
      </div>
      {actionError && <Notice tone="danger">{actionError}</Notice>}
      <TemplateDialog
        open={open}
        title={w.newTrigger}
        onClose={() => setOpen(false)}
        onSubmit={() => void create()}
        ready={name.trim() !== '' && eventName !== ''}
        error={error}
        saving={saving}
        fields={fields}
        onFieldsChange={setFields}
      >
        <Field label={w.name} required>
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
        <Field label={w.event} required>
          {(control) => (
            <Select
              {...control}
              name="event_name"
              options={(catalog?.events ?? []).map((item) => ({
                value: item.name,
                label: w.events[item.name] ?? item.description,
              }))}
              emptyText={t.common.noOptions}
              value={eventName}
              onValueChange={setEventName}
            />
          )}
        </Field>
        <Field label={w.productFilter}>
          {(control) => (
            <Select
              {...control}
              name="product_filter"
              options={[
                { value: '', label: w.anyProduct },
                ...products.map((item) => ({ value: String(item.id), label: item.name })),
              ]}
              emptyText={t.common.noOptions}
              value={productFilter}
              onValueChange={setProductFilter}
            />
          )}
        </Field>
      </TemplateDialog>
      <ListState
        loading={loading}
        loadFailed={loadFailed}
        empty={items.length === 0}
        emptyText={w.emptyTriggers}
      >
        <div className="grid gap-(--w-space-4) lg:grid-cols-2">
          {items.map((trigger) => (
            <Card key={trigger.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  {trigger.name}
                </Heading>
                <Checkbox
                  name={`enabled-${trigger.id}`}
                  checked={trigger.enabled}
                  onChange={(event) => void toggle(trigger, event.target.checked)}
                >
                  {w.enabled}
                </Checkbox>
              </div>
              <Text variant="body-sm">
                {w.when.replace('{event}', w.events[trigger.event_name] ?? trigger.event_name)}
              </Text>
              <Text variant="body-sm">{trigger.task_title}</Text>
              <div className="flex flex-wrap gap-(--w-space-2)">
                {trigger.product_filter_name && <Badge>{trigger.product_filter_name}</Badge>}
                {trigger.action && <Badge>{w.actions[trigger.action] ?? trigger.action}</Badge>}
                {trigger.assignee_name && <Badge>{trigger.assignee_name}</Badge>}
              </div>
              <Text variant="caption" tone="secondary">
                {trigger.last_fired_at
                  ? w.lastFired.replace('{date}', dates.format(new Date(trigger.last_fired_at)))
                  : w.never}
              </Text>
            </Card>
          ))}
        </div>
      </ListState>
    </div>
  );
}

const RUN_FILTERS = ['', 'queued', 'running', 'succeeded', 'failed', 'cancelled'] as const;
const AGENT_SOURCES = ['', 'github', 'worker'] as const;
const ALL_SOURCES = ['', 'queue', 'github', 'worker'] as const;

/** The queue: every attempt, newest first, with its task one click away. */
export function RunsPage({ scope = 'queue' }: { scope?: 'queue' | 'agents' | 'all' }) {
  const agentRuns = scope === 'agents';
  const { locale, t } = useLanguage();
  const w = t.work;
  const g = t.agents;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const [status, setStatus] = useState('');
  const [source, setSource] = useState(scope === 'queue' ? 'queue' : '');
  const [openTask, setOpenTask] = useState<number | null>(null);
  const [openRun, setOpenRun] = useState<number | null>(null);
  const query = new URLSearchParams({ limit: '200' });
  if (status) query.set('status', status);
  if (source) query.set('source', source);
  const { items, loading, loadFailed, reload } = useList<Run>(`/api/v1/runs/?${query}`);
  const shown = agentRuns ? items.filter((run) => run.source !== 'queue') : items;

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap justify-end gap-(--w-space-4)">
        {scope !== 'queue' && (
          <Field label={g.runtime}>
            {(control) => (
              <Select
                {...control}
                name="source"
                options={(scope === 'all' ? ALL_SOURCES : AGENT_SOURCES).map((value) => ({
                  value,
                  label: value ? g.sources[value] : w.allStatuses,
                }))}
                emptyText={t.common.noOptions}
                value={source}
                onValueChange={setSource}
              />
            )}
          </Field>
        )}
        <Field label={w.filterStatus}>
          {(control) => (
            <Select
              {...control}
              name="status"
              options={RUN_FILTERS.map((value) => ({
                value,
                label: value ? w.runStatuses[value] : w.allStatuses,
              }))}
              emptyText={t.common.noOptions}
              value={status}
              onValueChange={setStatus}
            />
          )}
        </Field>
      </div>
      <TaskDetailDialog taskId={openTask} onClose={() => setOpenTask(null)} onChanged={reload} />
      <RunDetailDialog runId={openRun} onClose={() => setOpenRun(null)} onChanged={reload} />
      <ListState
        loading={loading}
        loadFailed={loadFailed}
        empty={shown.length === 0}
        emptyText={agentRuns ? g.runsEmpty : w.emptyRuns}
      >
        <div className="grid gap-(--w-space-3)">
          {shown.map((run) => (
            <Card key={run.id} className="grid min-w-0 gap-(--w-space-2) wrap-anywhere">
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  {`${run.task_title} #${run.attempt}`}
                </Heading>
                <StatusBadge tone={RUN_TONES[run.status]}>{w.runStatuses[run.status]}</StatusBadge>
              </div>
              <Text variant="caption" tone="secondary">
                {[
                  run.agent_name,
                  run.action && (w.actions[run.action] ?? run.action),
                  dates.format(new Date(run.started_at)),
                  Number(run.cost_usd) > 0 && g.cost.replace('{cost}', run.cost_usd),
                  run.duration_ms !== null && w.duration.replace('{ms}', String(run.duration_ms)),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {run.error && <Text variant="body-sm">{run.error}</Text>}
              <div className="flex flex-wrap gap-(--w-space-2)">
                <Button
                  type="button"
                  size="compact"
                  variant="secondary"
                  icon="arrow-square-out"
                  onClick={() => setOpenRun(run.id)}
                  aria-label={`${w.seeTask} ${run.task_title}`}
                >
                  {w.seeTask}
                </Button>
                {run.task !== null && (
                  <Button
                    type="button"
                    size="compact"
                    variant="ghost"
                    icon="check"
                    onClick={() => setOpenTask(run.task)}
                  >
                    {w.tasksOf}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      </ListState>
    </div>
  );
}

/** The event bus log. */
export function EventsPage() {
  const { locale, t } = useLanguage();
  const w = t.work;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const { catalog } = useWorkOptions();
  const [name, setName] = useState('');
  const query = new URLSearchParams({ limit: '200' });
  if (name) query.set('name', name);
  const { items, loading, loadFailed } = useList<BusEvent>(`/api/v1/events/?${query}`);

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap justify-end">
        <Field label={w.event}>
          {(control) => (
            <Select
              {...control}
              name="name"
              options={[
                { value: '', label: w.allStatuses },
                ...(catalog?.events ?? []).map((item) => ({
                  value: item.name,
                  label: w.events[item.name] ?? item.description,
                })),
              ]}
              emptyText={t.common.noOptions}
              value={name}
              onValueChange={setName}
            />
          )}
        </Field>
      </div>
      <ListState
        loading={loading}
        loadFailed={loadFailed}
        empty={items.length === 0}
        emptyText={w.emptyEvents}
      >
        <div className="grid gap-(--w-space-3)">
          {items.map((event) => (
            <Card key={event.id} className="grid min-w-0 gap-(--w-space-2) wrap-anywhere">
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  {w.events[event.name] ?? event.name}
                </Heading>
                <StatusBadge tone={event.dispatched_at ? 'success' : 'neutral'}>
                  {event.dispatched_at ? w.dispatched : w.waiting}
                </StatusBadge>
              </div>
              <Text variant="caption" tone="secondary">
                {[
                  event.name,
                  dates.format(new Date(event.created_at)),
                  event.actor_name,
                  event.product_name,
                  event.task_count > 0 &&
                    w.tasksCreated.replace('{count}', String(event.task_count)),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {Object.keys(event.payload).length > 0 && (
                <Text variant="caption" className="min-w-0 break-all">
                  <Code>{JSON.stringify(event.payload)}</Code>
                </Text>
              )}
            </Card>
          ))}
        </div>
      </ListState>
    </div>
  );
}
