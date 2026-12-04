import { useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Form,
  Heading,
  Input,
  Notice,
  PageIntro,
  Row,
  Spinner,
  Text,
} from '@lumina-w/w-ui';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Client } from '../types/api';

export function ClientsPage() {
  const { auth } = useAuth();
  const { locale, t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_crm);

  const [items, setItems] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [showForm, setShowForm] = useState(false);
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

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest<Client>('/api/v1/clients/', {
        method: 'POST',
        body: JSON.stringify({ name, contact_name: contactName, email, phone }),
      });
      setName('');
      setContactName('');
      setEmail('');
      setPhone('');
      setShowForm(false);
      setLoadFailed(false);
      setLoading(true);
      setRevision((previous) => previous + 1);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? 'invalidClient' : 'saveError');
    } finally {
      setSubmitting(false);
    }
  }

  const numbers = new Intl.NumberFormat(locale);

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-center justify-between gap-(--w-space-4)">
        <PageIntro title={t.clients.title} variant="heading-lg" />
        {canEdit && (
          <Button
            type="button"
            variant={showForm ? 'secondary' : 'primary'}
            icon={showForm ? 'x' : 'plus'}
            disabled={submitting}
            disabledReason={t.clients.saving}
            aria-expanded={showForm}
            onClick={() => setShowForm((open) => !open)}
          >
            {showForm ? t.common.cancel : t.clients.add}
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
            pendingLabel={t.clients.saving}
          >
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
                    maxLength={40}
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                  />
                )}
              </Field>
            </div>
          </Form>
        </Card>
      )}

      {loading ? (
        <Spinner label={t.common.loading} />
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
    </div>
  );
}
