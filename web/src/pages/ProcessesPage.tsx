import { useEffect, useState, type FormEvent } from 'react';
import {
  Button,
  Card,
  Code,
  EmptyState,
  Field,
  Form,
  Heading,
  Input,
  Notice,
  PageIntro,
  Row,
  Spinner,
  StatusBadge,
  Text,
  Textarea,
} from '@lumina-w/w-ui';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { ProcessGuide } from '../types/api';

export function ProcessesPage() {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_crm);

  const [items, setItems] = useState<ProcessGuide[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [whenToUse, setWhenToUse] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<'invalidGuide' | 'saveError' | null>(null);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<ProcessGuide[]>('/api/v1/processes/', { signal: request.signal })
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
  }, [revision]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    const steps = stepsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((raw, idx) => {
        const requiresConfirmation = raw.startsWith('[confirm]');
        return {
          position: idx + 1,
          content: requiresConfirmation ? raw.replace('[confirm]', '').trim() : raw,
          requires_confirmation: requiresConfirmation,
        };
      });

    try {
      await apiRequest<ProcessGuide>('/api/v1/processes/', {
        method: 'POST',
        body: JSON.stringify({ title, when_to_use: whenToUse, steps }),
      });
      setTitle('');
      setWhenToUse('');
      setStepsText('');
      setShowForm(false);
      setLoadFailed(false);
      setLoading(true);
      setRevision((previous) => previous + 1);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? 'invalidGuide' : 'saveError');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-center justify-between gap-(--w-space-4)">
        <PageIntro title={t.processes.title} variant="heading-lg" />
        {canEdit && (
          <Button
            type="button"
            variant={showForm ? 'secondary' : 'primary'}
            icon={showForm ? 'x' : 'plus'}
            disabled={submitting}
            disabledReason={t.processes.saving}
            aria-expanded={showForm}
            onClick={() => setShowForm((open) => !open)}
          >
            {showForm ? t.common.cancel : t.processes.add}
          </Button>
        )}
      </div>

      {showForm && canEdit && (
        <Card>
          <Form
            onSubmit={handleCreate}
            noValidate={false}
            submitLabel={t.common.save}
            pending={submitting}
            pendingLabel={t.processes.saving}
          >
            {error && <Notice tone="danger">{t.processes[error]}</Notice>}
            <Field label={t.processes.guideTitle} required>
              {(control) => (
                <Input
                  {...control}
                  name="title"
                  maxLength={160}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              )}
            </Field>
            <Field label={t.processes.whenToUse} required>
              {(control) => (
                <Textarea
                  {...control}
                  name="when_to_use"
                  rows={2}
                  value={whenToUse}
                  onChange={(event) => setWhenToUse(event.target.value)}
                />
              )}
            </Field>
            <Field label={t.processes.steps} helper={t.processes.stepsHelp}>
              {(control) => (
                <Textarea
                  {...control}
                  name="steps"
                  rows={4}
                  value={stepsText}
                  onChange={(event) => setStepsText(event.target.value)}
                />
              )}
            </Field>
          </Form>
        </Card>
      )}

      {loading ? (
        <Spinner label={t.common.loading} />
      ) : loadFailed ? (
        <Notice tone="danger">{t.processes.loadError}</Notice>
      ) : items.length === 0 ? (
        <EmptyState title={t.common.empty} />
      ) : (
        <div className="grid gap-(--w-space-4)">
          {items.map((guide) => (
            <Card key={guide.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
              <div className="grid gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  {guide.title}
                </Heading>
                <Text variant="body-sm" tone="secondary">
                  <Text as="strong" variant="label-md">
                    {t.processes.whenToUse}:
                  </Text>{' '}
                  {guide.when_to_use}
                </Text>
              </div>
              {guide.steps.length > 0 && (
                <ol aria-label={t.processes.steps}>
                  {guide.steps.map((step) => (
                    <li key={step.position}>
                      <Row
                        className="flex-wrap wrap-anywhere"
                        label={<Code>{step.position}.</Code>}
                        actions={
                          step.requires_confirmation ? (
                            <StatusBadge tone="warning">
                              {t.processes.confirmationRequired}
                            </StatusBadge>
                          ) : undefined
                        }
                      >
                        <Text variant="body-sm">{step.content}</Text>
                      </Row>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
