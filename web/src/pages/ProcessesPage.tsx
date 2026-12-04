import { LoadingPage } from '../components/layout/LoadingPage';
import { useEffect, useState, type FormEvent } from 'react';
import {
  Button,
  Card,
  Dialog,
  Code,
  EmptyState,
  Field,
  Heading,
  Input,
  Notice,
  Row,
  StatusBadge,
  Text,
  Textarea,
} from '@lumina-w/w-ui';
import { DeleteRecordDialog } from '../components/records/DeleteRecordDialog';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import { isPendingApproval, writeAccess } from '../lib/approvals';
import type { ProcessGuide } from '../types/api';

export function ProcessesPage() {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const { canEdit } = writeAccess(auth.user, 'technical');
  const [sentForApproval, setSentForApproval] = useState(false);

  const [items, setItems] = useState<ProcessGuide[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ProcessGuide | null>(null);
  const [deleting, setDeleting] = useState<ProcessGuide | null>(null);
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

  const canSubmitCreate = Boolean(title.trim() && whenToUse.trim());

  function reload() {
    setLoadFailed(false);
    setLoading(true);
    setRevision((previous) => previous + 1);
  }

  function openForm(guide: ProcessGuide | null) {
    setEditing(guide);
    setTitle(guide?.title ?? '');
    setWhenToUse(guide?.when_to_use ?? '');
    setStepsText(
      (guide?.steps ?? [])
        .map((step) => (step.requires_confirmation ? `[confirm] ${step.content}` : step.content))
        .join('\n'),
    );
    setError(null);
    setShowForm(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting || !canSubmitCreate) return;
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
      const saved = await apiRequest<unknown>(
        editing ? `/api/v1/processes/${editing.id}/` : '/api/v1/processes/',
        {
          method: editing ? 'PATCH' : 'POST',
          body: JSON.stringify({ title, when_to_use: whenToUse, steps }),
        },
      );
      setSentForApproval(isPendingApproval(saved));
      setShowForm(false);
      setEditing(null);
      reload();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? 'invalidGuide' : 'saveError');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-(--w-space-6)">
      {sentForApproval && <Notice tone="success">{t.approvals.sentForApproval}</Notice>}
      <div className="flex flex-wrap items-center justify-end gap-(--w-space-4)">
        {canEdit && (
          <Button
            type="button"
            variant="secondary"
            icon="plus"
            disabled={submitting}
            disabledReason={t.processes.saving}
            aria-expanded={showForm}
            onClick={() => openForm(null)}
          >
            {t.processes.add}
          </Button>
        )}
      </div>

      {canEdit && (
        <Dialog
          className="m-auto"
          open={showForm}
          title={
            <Text as="span" variant="heading-sm">
              {editing ? t.processes.editTitle : t.processes.add}
            </Text>
          }
          onClose={() => setShowForm(false)}
        >
          <form className="w-form-layout mt-(--w-space-4)" onSubmit={handleSubmit}>
            {!editing && <Text tone="secondary">{t.processes.addDescription}</Text>}
            <div className="w-form-layout__fields">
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
            </div>
            <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
              <Button type="button" variant="secondary" icon="x" onClick={() => setShowForm(false)}>
                {t.common.cancel}
              </Button>
              <Button
                type="submit"
                icon="check"
                disabled={!canSubmitCreate}
                disabledReason={t.common.completeFields}
                loading={submitting}
                loadingLabel={t.processes.saving}
              >
                {t.common.save}
              </Button>
            </div>
          </form>
        </Dialog>
      )}

      {loading ? (
        <LoadingPage />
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
              {canEdit && (
                <div className="flex gap-(--w-space-2)" role="group" aria-label={t.common.actions}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    icon="pencil-simple"
                    aria-label={`${t.common.edit} ${guide.title}`}
                    onClick={() => openForm(guide)}
                  >
                    {t.common.edit}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    icon="trash"
                    tone="danger"
                    aria-label={`${t.common.delete} ${guide.title}`}
                    onClick={() => setDeleting(guide)}
                  >
                    {t.common.delete}
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      <DeleteRecordDialog
        path={deleting ? `/api/v1/processes/${deleting.id}/` : null}
        name={deleting?.title ?? ''}
        onClose={() => setDeleting(null)}
        onDeleted={(requested) => {
          setSentForApproval(requested);
          reload();
        }}
      />
    </div>
  );
}
