import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Field,
  Form,
  Heading,
  Input,
  Notice,
  PageIntro,
  Spinner,
  StatusBadge,
  Text,
  Textarea,
} from '@lumina-w/w-ui';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Product } from '../types/api';

export function ProductsPage() {
  const { auth } = useAuth();
  const { locale, t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_catalog);

  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<'invalidProduct' | 'saveError' | null>(null);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<Product[]>('/api/v1/products/', { signal: request.signal })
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
      await apiRequest<Product>('/api/v1/products/', {
        method: 'POST',
        body: JSON.stringify({ name, description, is_public: isPublic, state: 'active' }),
      });
      setName('');
      setDescription('');
      setIsPublic(false);
      setShowForm(false);
      reload();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? 'invalidProduct' : 'saveError');
    } finally {
      setSubmitting(false);
    }
  }

  function reload() {
    setLoadFailed(false);
    setLoading(true);
    setRevision((previous) => previous + 1);
  }

  const numbers = new Intl.NumberFormat(locale);

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-center justify-between gap-(--w-space-4)">
        <PageIntro title={t.products.title} variant="heading-lg" />
        {canEdit && (
          <Button
            type="button"
            variant={showForm ? 'secondary' : 'primary'}
            icon={showForm ? 'x' : 'plus'}
            disabled={submitting}
            disabledReason={t.products.saving}
            aria-expanded={showForm}
            onClick={() => setShowForm((open) => !open)}
          >
            {showForm ? t.common.cancel : t.products.add}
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
            pendingLabel={t.products.saving}
          >
            {error && <Notice tone="danger">{t.products[error]}</Notice>}
            <Field label={t.products.name} required>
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
            <Field label={t.products.description} required>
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
            <Checkbox
              name="is_public"
              checked={isPublic}
              onChange={(event) => setIsPublic(event.target.checked)}
            >
              {t.common.public}
            </Checkbox>
          </Form>
        </Card>
      )}

      {loading ? (
        <Spinner label={t.common.loading} />
      ) : loadFailed ? (
        <Notice tone="danger">{t.products.loadError}</Notice>
      ) : items.length === 0 ? (
        <EmptyState title={t.common.empty} />
      ) : (
        <div className="grid gap-(--w-space-4) sm:grid-cols-2 xl:grid-cols-3">
          {items.map((product) => (
            <Link key={product.id} to={`/products/${product.slug}`} className="grid min-w-0">
              <Card as="div" className="grid content-start gap-(--w-space-3) wrap-anywhere">
                <div className="flex flex-wrap items-start justify-between gap-(--w-space-2)">
                  <Heading level={2} variant="heading-xs" tone="link">
                    {product.name}
                  </Heading>
                  <StatusBadge tone={product.is_public ? 'success' : 'neutral'}>
                    {product.is_public ? t.common.public : t.common.internal}
                  </StatusBadge>
                </div>
                <Text variant="body-sm" tone="secondary" className="line-clamp-3">
                  {product.description}
                </Text>
                <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                  <Badge>{t.products.commercialStatuses[product.commercial_status]}</Badge>
                  <Text variant="caption" tone="secondary">
                    {numbers.format(product.client_count)} {t.common.clientsCount}
                  </Text>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
