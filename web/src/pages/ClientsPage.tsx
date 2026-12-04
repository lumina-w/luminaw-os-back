import { LoadingPage } from '../components/layout/LoadingPage';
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
  Row,
  Text,
} from '@lumina-w/w-ui';
import { DeleteRecordDialog } from '../components/records/DeleteRecordDialog';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import { isPendingApproval, writeAccess } from '../lib/approvals';
import type { Client } from '../types/api';

export function ClientsPage() {
  const { auth } = useAuth();
  const { locale, t } = useLanguage();
  const { canEdit } = writeAccess(auth.user, 'commercial');
  const [sentForApproval, setSentForApproval] = useState(false);

  const [items, setItems] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [deleting, setDeleting] = useState<Client | null>(null);
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<'invalidClient' | 'saveError' | null>(null);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<Client[]>('/api/v1/clients/', { signal: request.signal })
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

  const canSubmitCreate = Boolean(
    name.trim() && contactName.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()),
  );

  function reload() {
    setLoadFailed(false);
    setLoading(true);
    setRevision((previous) => previous + 1);
  }

  function openForm(client: Client | null) {
    setEditing(client);
    setName(client?.name ?? '');
    setContactName(client?.contact_name ?? '');
    setEmail(client?.email ?? '');
    setPhone(client?.phone ?? '');
    setError(null);
    setShowForm(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting || !canSubmitCreate) return;
    setError(null);
    setSubmitting(true);
    try {
      const saved = await apiRequest<unknown>(
        editing ? `/api/v1/clients/${editing.id}/` : '/api/v1/clients/',
        {
          method: editing ? 'PATCH' : 'POST',
          body: JSON.stringify({ name, contact_name: contactName, email, phone }),
        },
      );
      setSentForApproval(isPendingApproval(saved));
      setShowForm(false);
      setEditing(null);
      reload();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? 'invalidClient' : 'saveError');
    } finally {
      setSubmitting(false);
    }
  }

  const numbers = new Intl.NumberFormat(locale);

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
            disabledReason={t.clients.saving}
            aria-expanded={showForm}
            onClick={() => openForm(null)}
          >
            {t.clients.add}
          </Button>
        )}
      </div>

      {canEdit && (
        <Dialog
          className="m-auto"
          open={showForm}
          title={
            <Text as="span" variant="heading-sm">
              {editing ? t.clients.editTitle : t.clients.add}
            </Text>
          }
          onClose={() => setShowForm(false)}
        >
          <form className="w-form-layout mt-(--w-space-4)" onSubmit={handleSubmit}>
            {!editing && <Text tone="secondary">{t.clients.addDescription}</Text>}
            <div className="w-form-layout__fields">
              {error && <Notice tone="danger">{t.clients[error]}</Notice>}
              <div className="grid gap-(--w-space-4) sm:grid-cols-2">
                <Field label={t.clients.name} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="name"
                      maxLength={160}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  )}
                </Field>
                <Field label={t.clients.contact} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="contact_name"
                      maxLength={160}
                      value={contactName}
                      onChange={(event) => setContactName(event.target.value)}
                    />
                  )}
                </Field>
                <Field label={t.clients.email} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="email"
                      type="email"
                      maxLength={254}
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  )}
                </Field>
                <Field label={t.clients.phone}>
                  {(control) => (
                    <Input
                      {...control}
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      maxLength={40}
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                    />
                  )}
                </Field>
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
                loadingLabel={t.clients.saving}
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
        <Notice tone="danger">{t.clients.loadError}</Notice>
      ) : items.length === 0 ? (
        <EmptyState title={t.common.empty} />
      ) : (
        <Card>
          <ul>
            {items.map((client) => (
              <li key={client.id}>
                <Row
                  className="wrap-anywhere"
                  actions={
                    canEdit && (
                      <div
                        className="flex gap-(--w-space-2)"
                        role="group"
                        aria-label={t.common.actions}
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="compact"
                          icon="pencil-simple"
                          aria-label={`${t.common.edit} ${client.name}`}
                          onClick={() => openForm(client)}
                        >
                          {t.common.edit}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="compact"
                          icon="trash"
                          tone="danger"
                          aria-label={`${t.common.delete} ${client.name}`}
                          onClick={() => setDeleting(client)}
                        >
                          {t.common.delete}
                        </Button>
                      </div>
                    )
                  }
                  label={
                    <Heading level={2} variant="heading-xs">
                      {client.name}
                    </Heading>
                  }
                >
                  <dl className="flex flex-wrap gap-x-(--w-space-6) gap-y-(--w-space-2)">
                    <div>
                      <dt>
                        <Text as="span" variant="caption" tone="secondary">
                          {t.clients.contact}
                        </Text>
                      </dt>
                      <dd>
                        <Text as="span" variant="body-sm">
                          {client.contact_name}
                        </Text>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <Text as="span" variant="caption" tone="secondary">
                          {t.clients.email}
                        </Text>
                      </dt>
                      <dd>
                        <Text as="span" variant="body-sm">
                          {client.email}
                        </Text>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <Text as="span" variant="caption" tone="secondary">
                          {t.clients.relationships}
                        </Text>
                      </dt>
                      <dd>
                        <Badge>{numbers.format(client.relationship_count)}</Badge>
                      </dd>
                    </div>
                  </dl>
                </Row>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <DeleteRecordDialog
        path={deleting ? `/api/v1/clients/${deleting.id}/` : null}
        name={deleting?.name ?? ''}
        onClose={() => setDeleting(null)}
        onDeleted={(requested) => {
          setSentForApproval(requested);
          reload();
        }}
      />
    </div>
  );
}
