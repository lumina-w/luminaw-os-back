import { localizeSeededText } from '../i18n/translations';
import { LoadingPage } from '../components/layout/LoadingPage';
import { Link, useParams } from 'react-router-dom';
import { useEffect, useState, type FormEvent } from 'react';
import {
  Button,
  Card,
  Dialog,
  Checkbox,
  EmptyState,
  Field,
  Heading,
  Input,
  Notice,
  StatusBadge,
  Text,
  Textarea,
} from '@lumina-w/w-ui';
import { DeleteRecordDialog } from '../components/records/DeleteRecordDialog';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Service } from '../types/api';

export function ServicesPage() {
  const { slug } = useParams();
  const { auth } = useAuth();
  const { locale, t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_catalog);

  const [items, setItems] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [deleting, setDeleting] = useState<Service | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [scope, setScope] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [isPrimary, setIsPrimary] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<'invalidService' | 'saveError' | null>(null);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<Service[]>('/api/v1/services/', { signal: request.signal })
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

  const canSubmitCreate = Boolean(name.trim() && description.trim() && scope.trim());

  function reload() {
    setLoadFailed(false);
    setLoading(true);
    setRevision((previous) => previous + 1);
  }

  function openForm(service: Service | null) {
    setEditing(service);
    setName(service?.name ?? '');
    setDescription(service?.description ?? '');
    setScope(service?.scope ?? '');
    setIsPublic(service?.is_public ?? false);
    setIsPrimary(service?.is_primary ?? false);
    setError(null);
    setShowForm(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting || !canSubmitCreate) return;
    setError(null);
    setSubmitting(true);
    try {
      const fields = { name, description, scope, is_public: isPublic, is_primary: isPrimary };
      await apiRequest<Service>(editing ? `/api/v1/services/${editing.id}/` : '/api/v1/services/', {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify(editing ? fields : { ...fields, state: 'active' }),
      });
      setShowForm(false);
      setEditing(null);
      reload();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? 'invalidService' : 'saveError');
    } finally {
      setSubmitting(false);
    }
  }

  const visibleItems = slug ? items.filter((item) => item.slug === slug) : items;

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-center justify-end gap-(--w-space-4)">
        {canEdit && !slug && (
          <Button
            type="button"
            variant="secondary"
            icon="plus"
            disabled={submitting}
            disabledReason={t.services.saving}
            aria-expanded={showForm}
            onClick={() => openForm(null)}
          >
            {t.services.add}
          </Button>
        )}
      </div>

      {canEdit && (
        <Dialog
          className="m-auto"
          open={showForm}
          title={
            <Text as="span" variant="heading-sm">
              {editing ? t.services.editTitle : t.services.add}
            </Text>
          }
          onClose={() => setShowForm(false)}
        >
          <form className="w-form-layout mt-(--w-space-4)" onSubmit={handleSubmit}>
            {!editing && <Text tone="secondary">{t.services.addDescription}</Text>}
            <div className="w-form-layout__fields">
              {error && <Notice tone="danger">{t.services[error]}</Notice>}
              <Field label={t.services.name} required>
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
              <Field label={t.services.description} required>
                {(control) => (
                  <Textarea
                    {...control}
                    name="description"
                    rows={3}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                )}
              </Field>
              <Field label={t.services.scope} required>
                {(control) => (
                  <Textarea
                    {...control}
                    name="scope"
                    rows={2}
                    value={scope}
                    onChange={(event) => setScope(event.target.value)}
                  />
                )}
              </Field>
              <div className="flex flex-wrap gap-(--w-space-4)">
                <Checkbox
                  name="is_public"
                  checked={isPublic}
                  onChange={(event) => setIsPublic(event.target.checked)}
                >
                  {t.common.public}
                </Checkbox>
                <Checkbox
                  name="is_primary"
                  checked={isPrimary}
                  onChange={(event) => setIsPrimary(event.target.checked)}
                >
                  {t.services.primary}
                </Checkbox>
              </div>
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
                loadingLabel={t.services.saving}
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
        <Notice tone="danger">{t.services.loadError}</Notice>
      ) : visibleItems.length === 0 ? (
        <EmptyState title={t.common.empty} />
      ) : (
        <div className="grid gap-(--w-space-4) sm:grid-cols-2">
          {visibleItems.map((service) => (
            <Card
              key={service.id}
              className="grid min-w-0 content-start gap-(--w-space-3) wrap-anywhere"
            >
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  <Link to={`/services/${service.slug}`}>
                    {localizeSeededText(service.name, locale)}
                  </Link>
                </Heading>
                <StatusBadge tone={service.is_public ? 'success' : 'neutral'}>
                  {service.is_public ? t.common.public : t.common.internal}
                </StatusBadge>
              </div>
              <Text variant="body-sm" tone="secondary">
                {localizeSeededText(service.description, locale)}
              </Text>
              <Text variant="body-sm" tone="secondary">
                <Text as="strong" variant="label-md">
                  {t.services.scope}:
                </Text>{' '}
                {localizeSeededText(service.scope, locale)}
              </Text>
              {canEdit && (
                <div className="flex gap-(--w-space-2)" role="group" aria-label={t.common.actions}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    icon="pencil-simple"
                    aria-label={`${t.common.edit} ${localizeSeededText(service.name, locale)}`}
                    onClick={() => openForm(service)}
                  >
                    {t.common.edit}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    icon="trash"
                    tone="danger"
                    aria-label={`${t.common.delete} ${localizeSeededText(service.name, locale)}`}
                    onClick={() => setDeleting(service)}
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
        path={deleting ? `/api/v1/services/${deleting.id}/` : null}
        name={deleting ? localizeSeededText(deleting.name, locale) : ''}
        onClose={() => setDeleting(null)}
        onDeleted={reload}
      />
    </div>
  );
}
