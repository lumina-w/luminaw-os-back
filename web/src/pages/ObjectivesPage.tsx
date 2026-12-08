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
  ProgressBar,
  Select,
  StatusBadge,
  Text,
  Textarea,
} from '@lumina-w/w-ui';
import { LoadingPage } from '@/components/layout/LoadingPage';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { apiRequest } from '@/lib/api';
import { OBJECTIVE_TONES, apiMessage, useWorkOptions } from '@/lib/work';
import type { Objective, ObjectiveStatus } from '@/types/api';
import { ObjectivePlanPanel } from '@/pages/OrchestrationPages';
import { TasksPage } from '@/pages/TasksPage';

const STATUSES: ObjectiveStatus[] = [
  'draft',
  'proposed',
  'approved',
  'running',
  'done',
  'cancelled',
];

/** Objectives with their progress; opening one lists its tasks. The owner creates and moves them. */
export function ObjectivesPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const w = t.work;
  const owner = auth.user?.role === 'owner';
  const { products } = useWorkOptions();

  const [objectives, setObjectives] = useState<Objective[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<Objective | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [product, setProduct] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<Objective[]>('/api/v1/objectives/', { signal: request.signal })
      .then((data) => {
        if (request.signal.aborted) return;
        setObjectives(data);
        setSelected((current) => data.find((item) => item.id === current?.id) ?? null);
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

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setFormError(null);
    try {
      await apiRequest<Objective>('/api/v1/objectives/', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description,
          product: product ? Number(product) : null,
        }),
      });
      setShowForm(false);
      reload();
    } catch (err) {
      setFormError(apiMessage(err, w.saveError));
    } finally {
      setSaving(false);
    }
  }

  async function move(objective: Objective, status: string) {
    setActionError(null);
    try {
      await apiRequest<Objective>(`/api/v1/objectives/${objective.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      reload();
    } catch (err) {
      setActionError(apiMessage(err, w.actionError));
    }
  }

  return (
    <div className="grid gap-(--w-space-6)">
      {owner && (
        <div className="flex flex-wrap justify-end gap-(--w-space-4)">
          <Button
            type="button"
            variant="secondary"
            icon="plus"
            onClick={() => {
              setTitle('');
              setDescription('');
              setProduct('');
              setFormError(null);
              setShowForm(true);
            }}
          >
            {w.newObjective}
          </Button>
        </div>
      )}
      {actionError && <Notice tone="danger">{actionError}</Notice>}

      <Dialog
        className="m-auto"
        open={showForm}
        title={
          <Text as="span" variant="heading-sm">
            {w.newObjective}
          </Text>
        }
        onClose={() => setShowForm(false)}
      >
        <form className="w-form-layout mt-(--w-space-4)" onSubmit={create}>
          <div className="w-form-layout__fields">
            {formError && <Notice tone="danger">{formError}</Notice>}
            <Field label={w.title} required>
              {(control) => (
                <Input
                  {...control}
                  name="title"
                  maxLength={200}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              )}
            </Field>
            <Field label={w.description}>
              {(control) => (
                <Textarea
                  {...control}
                  name="description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              )}
            </Field>
            <Field label={w.product}>
              {(control) => (
                <Select
                  {...control}
                  name="product"
                  options={[
                    { value: '', label: w.noProduct },
                    ...products.map((item) => ({ value: String(item.id), label: item.name })),
                  ]}
                  emptyText={t.common.noOptions}
                  value={product}
                  onValueChange={setProduct}
                />
              )}
            </Field>
          </div>
          <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
            <Button type="button" variant="secondary" icon="x" onClick={() => setShowForm(false)}>
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              icon="check"
              disabled={!title.trim()}
              disabledReason={t.common.completeFields}
              loading={saving}
              loadingLabel={w.saving}
            >
              {t.common.create}
            </Button>
          </div>
        </form>
      </Dialog>

      {loading ? (
        <LoadingPage />
      ) : loadFailed ? (
        <Notice tone="danger">{w.loadError}</Notice>
      ) : objectives.length === 0 ? (
        <EmptyState title={w.emptyObjectives} />
      ) : (
        <div className="grid gap-(--w-space-4) lg:grid-cols-2">
          {objectives.map((objective) => (
            <Card key={objective.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  {objective.title}
                </Heading>
                <StatusBadge tone={OBJECTIVE_TONES[objective.status]}>
                  {w.objectiveStatuses[objective.status]}
                </StatusBadge>
              </div>
              {objective.description && (
                <Text variant="body-sm" tone="secondary">
                  {objective.description}
                </Text>
              )}
              {objective.product_name && (
                <div>
                  <Badge>{objective.product_name}</Badge>
                </div>
              )}
              <ProgressBar
                value={
                  objective.task_total
                    ? Math.round((objective.task_done / objective.task_total) * 100)
                    : 0
                }
                label={w.progress
                  .replace('{done}', String(objective.task_done))
                  .replace('{total}', String(objective.task_total))}
              />
              <Text variant="caption" tone="secondary">
                {w.progress
                  .replace('{done}', String(objective.task_done))
                  .replace('{total}', String(objective.task_total))}
              </Text>
              <div className="flex flex-wrap items-end justify-between gap-(--w-space-2)">
                {owner && (
                  <Field label={w.filterStatus}>
                    {(control) => (
                      <Select
                        {...control}
                        name={`status-${objective.id}`}
                        options={STATUSES.map((value) => ({
                          value,
                          label: w.objectiveStatuses[value],
                        }))}
                        emptyText={t.common.noOptions}
                        value={objective.status}
                        onValueChange={(next) => void move(objective, next)}
                      />
                    )}
                  </Field>
                )}
                <Button
                  type="button"
                  size="compact"
                  variant="secondary"
                  icon="list-bullets"
                  onClick={() => setSelected(objective)}
                  aria-label={`${w.seeTask} ${objective.title}`}
                >
                  {w.tasksOf}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {selected && (
        <section className="grid gap-(--w-space-4)">
          <Heading level={2} variant="heading-sm">
            {`${w.tasksOf}: ${selected.title}`}
          </Heading>
          <ObjectivePlanPanel objective={selected} onChanged={reload} />
          <TasksPage key={`${selected.id}-${selected.status}`} view="all" objective={selected} />
        </section>
      )}
    </div>
  );
}
