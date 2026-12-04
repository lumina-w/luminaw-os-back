import { useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Code,
  Dialog,
  Field,
  Heading,
  Notice,
  Row,
  StatusBadge,
  Text,
  TextLink,
  Textarea,
} from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import { apiRequest } from '../../lib/api';
import { RUN_TONES, apiMessage } from '../../lib/work';
import type { Run } from '../../types/api';
import { LoadingPage } from '../layout/LoadingPage';

const FINISHED = ['succeeded', 'failed', 'cancelled'];

/** One run: model, tokens, cost, duration, logs and evidence; while it runs, cancel it or add instructions. */
export function RunDetailDialog({
  runId,
  onClose,
  onChanged,
}: {
  runId: number | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { locale, t } = useLanguage();
  const w = t.work;
  const g = t.agents;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

  const [run, setRun] = useState<Run | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');

  useEffect(() => {
    if (runId === null) return;
    const request = new AbortController();
    setRun(null);
    setLoadFailed(false);
    setError(null);
    setText('');
    apiRequest<Run>(`/api/v1/runs/${runId}/`, { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setRun(data);
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadFailed(true);
      });
    return () => request.abort();
  }, [runId]);

  async function send(path: 'cancel' | 'intervene', body: object = {}) {
    if (!run || busy) return;
    setBusy(true);
    setError(null);
    try {
      setRun(
        await apiRequest<Run>(`/api/v1/runs/${run.id}/${path}/`, {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      );
      setText('');
      onChanged();
    } catch (err) {
      setError(apiMessage(err, w.actionError));
    } finally {
      setBusy(false);
    }
  }

  function intervene(event: FormEvent) {
    event.preventDefault();
    if (text.trim()) void send('intervene', { text: text.trim() });
  }

  const open = run !== null && !FINISHED.includes(run.status);

  return (
    <Dialog
      className="m-auto"
      open={runId !== null}
      title={
        <Text as="span" variant="heading-sm">
          {run ? `${run.task_title || run.agent_name || ''} #${run.attempt}` : w.runs}
        </Text>
      }
      onClose={onClose}
    >
      {loadFailed ? (
        <Notice tone="danger">{w.loadError}</Notice>
      ) : !run ? (
        <LoadingPage />
      ) : (
        <div className="grid min-w-0 gap-(--w-space-4) pt-(--w-space-4) wrap-anywhere">
          {error && <Notice tone="danger">{error}</Notice>}
          <div className="flex flex-wrap gap-(--w-space-2)">
            <StatusBadge tone={RUN_TONES[run.status]}>{w.runStatuses[run.status]}</StatusBadge>
            <Badge>{g.sources[run.source] ?? run.source}</Badge>
            {run.agent_name && <Badge>{run.agent_name}</Badge>}
            {run.cancel_requested && <Badge>{g.cancelRequested}</Badge>}
          </div>
          <ul>
            <li>
              <Row label={w.started}>
                <Text variant="body-sm">{dates.format(new Date(run.started_at))}</Text>
              </Row>
            </li>
            {run.duration_ms !== null && (
              <li>
                <Row label={w.durationLabel}>
                  <Text variant="body-sm">
                    {w.duration.replace('{ms}', String(run.duration_ms))}
                  </Text>
                </Row>
              </li>
            )}
            {run.model && (
              <li>
                <Row label={g.model}>
                  <Text variant="body-sm">{run.model}</Text>
                </Row>
              </li>
            )}
            {(run.input_tokens > 0 || run.output_tokens > 0) && (
              <li>
                <Row label={g.usage}>
                  <Text variant="body-sm">
                    {`${g.tokens
                      .replace('{input}', String(run.input_tokens))
                      .replace('{output}', String(run.output_tokens))} · ${g.cost.replace(
                      '{cost}',
                      run.cost_usd,
                    )}`}
                  </Text>
                </Row>
              </li>
            )}
          </ul>
          {run.url && (
            <TextLink href={run.url} target="_blank" rel="noreferrer">
              {run.url}
            </TextLink>
          )}
          {run.error && <Notice tone="danger">{run.error}</Notice>}
          {run.evidence.length > 0 && (
            <section className="grid gap-(--w-space-2)">
              <Heading level={3} variant="heading-xs">
                {w.evidence}
              </Heading>
              <ul className="grid gap-(--w-space-1)">
                {run.evidence.map((item) => (
                  <li key={`${item.label}-${item.url}`}>
                    <TextLink href={item.url} target="_blank" rel="noreferrer">
                      {item.label}
                    </TextLink>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {run.logs && (
            <Text variant="caption" className="min-w-0 break-all whitespace-pre-wrap">
              <Code>{run.logs}</Code>
            </Text>
          )}
          {run.interventions.length > 0 && (
            <section className="grid gap-(--w-space-2)">
              <Heading level={3} variant="heading-xs">
                {g.intervene}
              </Heading>
              <ul>
                {run.interventions.map((item) => (
                  <li key={item.at}>
                    <Row label={`${item.by} · ${dates.format(new Date(item.at))}`}>
                      <Text variant="body-sm">{item.text}</Text>
                    </Row>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {open && (
            <form className="w-form-layout" onSubmit={intervene}>
              <div className="w-form-layout__fields">
                <Field label={g.interventionText}>
                  {(control) => (
                    <Textarea
                      {...control}
                      name="intervention"
                      maxLength={2000}
                      value={text}
                      onChange={(event) => setText(event.target.value)}
                    />
                  )}
                </Field>
              </div>
              <div className="flex flex-wrap justify-end gap-(--w-space-2)">
                <Button
                  type="button"
                  variant="secondary"
                  size="compact"
                  icon="x"
                  disabled={busy || run.cancel_requested}
                  disabledReason={g.cancelRequested}
                  onClick={() => void send('cancel')}
                >
                  {g.cancelRun}
                </Button>
                <Button
                  type="submit"
                  size="compact"
                  icon="paper-plane-tilt"
                  disabled={busy || !text.trim()}
                  disabledReason={t.common.completeFields}
                >
                  {g.intervene}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </Dialog>
  );
}
