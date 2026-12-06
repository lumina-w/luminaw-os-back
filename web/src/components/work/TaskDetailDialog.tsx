import { useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Code,
  Dialog,
  Field,
  Heading,
  Input,
  Notice,
  Row,
  StatusBadge,
  Text,
  TextLink,
  Textarea,
} from '@lumina-w/w-ui';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { apiRequest } from '../../lib/api';
import { useQueuedNotice } from '../../hooks/useQueuedNotice';
import { RUN_TONES, TASK_TONES, apiMessage } from '../../lib/work';
import type { TaskDetail } from '../../types/api';
import { LoadingPage } from '../layout/LoadingPage';

type Move = 'start' | 'block' | 'cancel' | 'retry';

const MOVE_ICONS = {
  start: 'arrow-right',
  block: 'clock',
  retry: 'arrow-bend-down-right',
  cancel: 'x',
} as const;

/** One task: details, evidence, dependencies, runs and history, with the moves the caller may make. */
export function TaskDetailDialog({
  taskId,
  onClose,
  onChanged,
}: {
  taskId: number | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { locale, t } = useLanguage();
  const queued = useQueuedNotice();
  const { auth } = useAuth();
  const owner = auth.user?.role === 'owner';
  const w = t.work;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const days = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });

  const [task, setTask] = useState<TaskDetail | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [evidenceLabel, setEvidenceLabel] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (taskId === null) return;
    const request = new AbortController();
    setTask(null);
    setLoadFailed(false);
    setError(null);
    setCompleting(false);
    apiRequest<TaskDetail>(`/api/v1/tasks/${taskId}/`, { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setTask(data);
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadFailed(true);
      });
    return () => request.abort();
  }, [taskId]);

  async function send(path: string, body: object = {}) {
    if (!task || busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await apiRequest<TaskDetail>(`/api/v1/tasks/${task.id}/${path}/`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setTask(updated);
      setCompleting(false);
      onChanged();
    } catch (err) {
      if (queued(err)) {
        setCompleting(false);
        onChanged();
      } else setError(apiMessage(err, w.actionError));
    } finally {
      setBusy(false);
    }
  }

  function complete(event: FormEvent) {
    event.preventDefault();
    const evidence =
      evidenceLabel.trim() && evidenceUrl.trim()
        ? [{ label: evidenceLabel.trim(), url: evidenceUrl.trim() }]
        : [];
    void send('complete', { evidence, note });
  }

  const result = (task?.result ?? null) as {
    draft?: { title: string; body: string; acceptance_criteria: string[] };
    published?: string | null;
  } | null;
  const draft = result?.draft;
  const published = result?.published;

  const moves: { key: Move; label: string; allowed: boolean }[] = task
    ? [
        { key: 'start', label: w.start, allowed: task.can.start },
        { key: 'block', label: w.block, allowed: task.can.block },
        { key: 'retry', label: w.retry, allowed: task.can.retry },
        { key: 'cancel', label: w.cancelTask, allowed: task.can.cancel },
      ]
    : [];

  return (
    <Dialog
      className="m-auto"
      open={taskId !== null}
      title={
        <Text as="span" variant="heading-sm">
          {task?.title ?? w.tasksOf}
        </Text>
      }
      onClose={onClose}
    >
      {loadFailed ? (
        <Notice tone="danger">{w.loadError}</Notice>
      ) : !task ? (
        <LoadingPage />
      ) : (
        <div className="grid min-w-0 gap-(--w-space-4) pt-(--w-space-4) wrap-anywhere">
          {error && <Notice tone="danger">{error}</Notice>}
          <div className="flex flex-wrap gap-(--w-space-2)">
            <StatusBadge tone={TASK_TONES[task.status]}>{w.statuses[task.status]}</StatusBadge>
            <Badge>{w.departments[task.department] ?? task.department}</Badge>
            <Badge>{w.priorities[task.priority] ?? task.priority}</Badge>
            {task.product_name && <Badge>{task.product_name}</Badge>}
            {task.automated && <Badge>{w.automated}</Badge>}
          </div>
          {task.description && <Text variant="body-sm">{task.description}</Text>}
          <ul>
            {task.objective_title && (
              <li>
                <Row label={w.objective}>
                  <Text variant="body-sm">{task.objective_title}</Text>
                </Row>
              </li>
            )}
            {task.automated ? (
              <li>
                <Row label={w.action}>
                  <Text variant="body-sm">{w.actions[task.action] ?? task.action}</Text>
                </Row>
              </li>
            ) : (
              <li>
                <Row label={w.assignee}>
                  <Text variant="body-sm">
                    {task.assignee_name
                      ? task.assignee_kind === 'agent'
                        ? `${task.assignee_name} (${w.agent})`
                        : task.assignee_name
                      : w.unassigned}
                  </Text>
                </Row>
              </li>
            )}
            {task.due_date && (
              <li>
                <Row label={w.dueDate}>
                  <Text variant="body-sm">{days.format(new Date(task.due_date))}</Text>
                </Row>
              </li>
            )}
            {task.automated && (
              <li>
                <Row label={w.maxAttempts}>
                  <Text variant="body-sm">
                    {w.attempts
                      .replace('{attempt}', String(task.attempts))
                      .replace('{max}', String(task.max_attempts))}
                    {task.next_attempt_at &&
                      `. ${w.nextAttempt.replace('{date}', dates.format(new Date(task.next_attempt_at)))}`}
                  </Text>
                </Row>
              </li>
            )}
          </ul>

          {task.dependencies.length > 0 && (
            <section className="grid gap-(--w-space-2)">
              <Heading level={3} variant="heading-xs">
                {w.dependencies}
              </Heading>
              <ul>
                {task.dependencies.map((dependency) => (
                  <li key={dependency.id}>
                    <Row label={dependency.title}>
                      <StatusBadge tone={TASK_TONES[dependency.status]}>
                        {w.statuses[dependency.status]}
                      </StatusBadge>
                    </Row>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {task.evidence.length > 0 && (
            <section className="grid gap-(--w-space-2)">
              <Heading level={3} variant="heading-xs">
                {w.evidence}
              </Heading>
              <ul className="grid gap-(--w-space-1)">
                {task.evidence.map((item) => (
                  <li key={`${item.label}-${item.url}`}>
                    <TextLink href={item.url} target="_blank" rel="noreferrer">
                      {item.label}
                    </TextLink>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {draft && (
            <section className="grid gap-(--w-space-2)">
              <Heading level={3} variant="heading-xs">
                {t.orchestration.draft}
              </Heading>
              <Text variant="label-md">{draft.title}</Text>
              <Text variant="body-sm" className="whitespace-pre-wrap">
                {draft.body}
              </Text>
              <ul>
                {draft.acceptance_criteria.map((line) => (
                  <li key={line}>
                    <Text variant="caption">{`✓ ${line}`}</Text>
                  </li>
                ))}
              </ul>
              {published ? (
                <Badge>{t.orchestration.published}</Badge>
              ) : (
                owner && (
                  <div>
                    <Button
                      type="button"
                      size="compact"
                      icon="logo-github"
                      disabled={busy}
                      disabledReason={w.saving}
                      onClick={() => void send('publish-issue')}
                    >
                      {t.orchestration.publishIssue}
                    </Button>
                  </div>
                )
              )}
            </section>
          )}

          {task.result !== null && task.result !== undefined && !draft && (
            <section className="grid gap-(--w-space-2)">
              <Heading level={3} variant="heading-xs">
                {w.result}
              </Heading>
              <Text variant="body-sm" className="min-w-0 break-all">
                <Code>{JSON.stringify(task.result)}</Code>
              </Text>
            </section>
          )}

          {task.runs.length > 0 && (
            <section className="grid gap-(--w-space-2)">
              <Heading level={3} variant="heading-xs">
                {w.runs}
              </Heading>
              <ul>
                {task.runs.map((run) => (
                  <li key={run.id}>
                    <Row
                      label={`#${run.attempt} ${dates.format(new Date(run.started_at))}`}
                      className="flex-wrap wrap-anywhere"
                    >
                      <div className="flex flex-wrap items-center gap-(--w-space-2)">
                        <StatusBadge tone={RUN_TONES[run.status]}>
                          {w.runStatuses[run.status]}
                        </StatusBadge>
                        {run.duration_ms !== null && (
                          <Text variant="caption" tone="secondary">
                            {w.duration.replace('{ms}', String(run.duration_ms))}
                          </Text>
                        )}
                        {run.error && <Text variant="caption">{run.error}</Text>}
                      </div>
                    </Row>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {task.history.length > 0 && (
            <section className="grid gap-(--w-space-2)">
              <Heading level={3} variant="heading-xs">
                {w.history}
              </Heading>
              <ul>
                {task.history.map((entry) => (
                  <li key={entry.id}>
                    <Row label={dates.format(new Date(entry.created_at))} className="flex-wrap">
                      <Text variant="caption">
                        {[
                          entry.actor_label,
                          entry.changes.status
                            ? (w.statuses[String(entry.changes.status.after)] ??
                              String(entry.changes.status.after))
                            : t.audit.actions[entry.action],
                          entry.note,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </Row>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {completing ? (
            <form className="w-form-layout" onSubmit={complete}>
              <div className="w-form-layout__fields">
                <Field label={w.evidenceLabel}>
                  {(control) => (
                    <Input
                      {...control}
                      name="evidence-label"
                      maxLength={120}
                      value={evidenceLabel}
                      onChange={(event) => setEvidenceLabel(event.target.value)}
                    />
                  )}
                </Field>
                <Field label={w.evidenceUrl}>
                  {(control) => (
                    <Input
                      {...control}
                      name="evidence-url"
                      type="url"
                      maxLength={500}
                      value={evidenceUrl}
                      onChange={(event) => setEvidenceUrl(event.target.value)}
                    />
                  )}
                </Field>
                <Field label={w.note}>
                  {(control) => (
                    <Textarea
                      {...control}
                      name="note"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                    />
                  )}
                </Field>
              </div>
              <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
                <Button
                  type="button"
                  variant="secondary"
                  icon="x"
                  onClick={() => setCompleting(false)}
                >
                  {t.common.cancel}
                </Button>
                <Button type="submit" icon="check" loading={busy} loadingLabel={w.saving}>
                  {w.complete}
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap justify-end gap-(--w-space-2)">
              {moves
                .filter((move) => move.allowed)
                .map((move) => (
                  <Button
                    key={move.key}
                    icon={MOVE_ICONS[move.key]}
                    type="button"
                    variant="secondary"
                    size="compact"
                    disabled={busy}
                    disabledReason={w.saving}
                    onClick={() => void send(move.key)}
                  >
                    {move.label}
                  </Button>
                ))}
              {task.can.edit &&
                task.assignee_kind === 'agent' &&
                !task.automated &&
                !task.external_ref && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="compact"
                    icon="paper-plane-tilt"
                    disabled={busy}
                    disabledReason={w.saving}
                    onClick={() => void send('dispatch')}
                  >
                    {t.agents.dispatch}
                  </Button>
                )}
              {task.can.complete && (
                <Button
                  type="button"
                  variant="primary"
                  size="compact"
                  icon="check"
                  disabled={busy}
                  disabledReason={w.saving}
                  onClick={() => {
                    setEvidenceLabel('');
                    setEvidenceUrl('');
                    setNote('');
                    setCompleting(true);
                  }}
                >
                  {w.complete}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
