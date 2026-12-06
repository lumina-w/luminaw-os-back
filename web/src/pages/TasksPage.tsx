import { useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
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
import {
  TaskFields,
  emptyTaskFields,
  paramsComplete,
  type TaskFieldsValue,
} from '../components/work/TaskFields';
import { TaskDetailDialog } from '../components/work/TaskDetailDialog';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { useQueuedNotice } from '../hooks/useQueuedNotice';
import { TASK_TONES, apiMessage, useWorkOptions } from '../lib/work';
import type { Objective, Task, TaskStatus } from '../types/api';

const STATUSES: TaskStatus[] = [
  'todo',
  'in_progress',
  'blocked',
  'queued',
  'running',
  'done',
  'failed',
  'cancelled',
];

/** "My tasks" for anyone; "All" lists every task the caller may see. An objective narrows it. */
export function TasksPage({
  view,
  objective,
  department,
}: {
  view: 'mine' | 'all';
  objective?: Objective;
  department?: string;
}) {
  const { locale, t } = useLanguage();
  const queued = useQueuedNotice();
  const { auth } = useAuth();
  const w = t.work;
  const owner = auth.user?.role === 'owner';
  const days = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const { catalog, products } = useWorkOptions();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [status, setStatus] = useState(objective ? '' : 'open');
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [openTask, setOpenTask] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [fields, setFields] = useState<TaskFieldsValue>(emptyTaskFields);
  const [dueDate, setDueDate] = useState('');
  const [objectiveId, setObjectiveId] = useState('');
  const [objectives, setObjectives] = useState<Objective[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const request = new AbortController();
    const query = new URLSearchParams();
    if (view === 'mine') query.set('mine', '1');
    if (objective) query.set('objective', String(objective.id));
    if (department) query.set('department', department);
    if (status === 'open') query.set('open', '1');
    else if (status) query.set('status', status);
    apiRequest<Task[]>(`/api/v1/tasks/?${query}`, { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setTasks(data);
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadFailed(true);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [view, objective, department, status, revision]);

  function reload() {
    setLoading(true);
    setLoadFailed(false);
    setRevision((previous) => previous + 1);
  }

  function openForm() {
    setFields({ ...emptyTaskFields, product: objective?.product ?? null });
    setDueDate('');
    setObjectiveId(objective ? String(objective.id) : '');
    setFormError(null);
    setShowForm(true);
    if (!objective) {
      apiRequest<Objective[]>('/api/v1/objectives/')
        .then(setObjectives)
        .catch(() => setObjectives([]));
    }
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!fields.title.trim() || saving) return;
    setSaving(true);
    setFormError(null);
    try {
      await apiRequest<Task>('/api/v1/tasks/', {
        method: 'POST',
        body: JSON.stringify({
          ...fields,
          title: fields.title.trim(),
          assignee: fields.action ? null : fields.assignee,
          due_date: dueDate || null,
          objective: objectiveId ? Number(objectiveId) : null,
        }),
      });
      setShowForm(false);
      reload();
    } catch (err) {
      if (queued(err)) setShowForm(false);
      else setFormError(apiMessage(err, w.saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-end justify-between gap-(--w-space-4)">
        <Field label={w.filterStatus}>
          {(control) => (
            <Select
              {...control}
              name="status"
              options={[
                { value: 'open', label: w.openOnly },
                { value: '', label: w.allStatuses },
                ...STATUSES.map((value) => ({ value, label: w.statuses[value] })),
              ]}
              emptyText={t.common.noOptions}
              value={status}
              onValueChange={(next) => {
                setLoading(true);
                setLoadFailed(false);
                setStatus(next);
              }}
            />
          )}
        </Field>
        {owner && (
          <Button type="button" variant="secondary" icon="plus" onClick={openForm}>
            {w.newTask}
          </Button>
        )}
      </div>

      <Dialog
        className="m-auto"
        open={showForm}
        title={
          <Text as="span" variant="heading-sm">
            {w.newTask}
          </Text>
        }
        onClose={() => setShowForm(false)}
      >
        <form className="w-form-layout mt-(--w-space-4)" onSubmit={create}>
          <div className="w-form-layout__fields">
            {formError && <Notice tone="danger">{formError}</Notice>}
            <TaskFields value={fields} onChange={setFields} catalog={catalog} products={products} />
            <Field label={w.dueDate}>
              {(control) => (
                <Input
                  {...control}
                  name="due_date"
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                />
              )}
            </Field>
            {!objective && (
              <Field label={w.objective}>
                {(control) => (
                  <Select
                    {...control}
                    name="objective"
                    options={[
                      { value: '', label: w.noObjective },
                      ...objectives.map((item) => ({ value: String(item.id), label: item.title })),
                    ]}
                    emptyText={t.common.noOptions}
                    value={objectiveId}
                    onValueChange={setObjectiveId}
                  />
                )}
              </Field>
            )}
          </div>
          <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
            <Button type="button" variant="secondary" icon="x" onClick={() => setShowForm(false)}>
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              icon="check"
              disabled={!fields.title.trim() || !paramsComplete(fields, catalog)}
              disabledReason={t.common.completeFields}
              loading={saving}
              loadingLabel={w.saving}
            >
              {t.common.create}
            </Button>
          </div>
        </form>
      </Dialog>

      <TaskDetailDialog taskId={openTask} onClose={() => setOpenTask(null)} onChanged={reload} />

      {loading ? (
        <LoadingPage />
      ) : loadFailed ? (
        <Notice tone="danger">{w.loadError}</Notice>
      ) : tasks.length === 0 ? (
        <EmptyState title={view === 'mine' ? w.emptyMine : w.emptyAll} />
      ) : (
        <div className="grid gap-(--w-space-4) lg:grid-cols-2">
          {tasks.map((task) => (
            <Card key={task.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  {task.title}
                </Heading>
                <StatusBadge tone={TASK_TONES[task.status]}>{w.statuses[task.status]}</StatusBadge>
              </div>
              <div className="flex flex-wrap gap-(--w-space-2)">
                <Badge>{w.priorities[task.priority] ?? task.priority}</Badge>
                <Badge>{w.departments[task.department] ?? task.department}</Badge>
                {task.product_name && <Badge>{task.product_name}</Badge>}
                {task.automated && <Badge>{w.automated}</Badge>}
                {task.schedule !== null && <Badge>{w.fromSchedule}</Badge>}
                {task.trigger !== null && <Badge>{w.fromTrigger}</Badge>}
              </div>
              <Text variant="caption" tone="secondary">
                {[
                  task.automated
                    ? (w.actions[task.action] ?? task.action)
                    : (task.assignee_name ?? w.unassigned),
                  task.due_date && w.due.replace('{date}', days.format(new Date(task.due_date))),
                  task.objective_title,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <div>
                <Button
                  type="button"
                  size="compact"
                  variant="secondary"
                  icon="arrow-square-out"
                  onClick={() => setOpenTask(task.id)}
                  aria-label={`${w.seeTask} ${task.title}`}
                >
                  {w.seeTask}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
