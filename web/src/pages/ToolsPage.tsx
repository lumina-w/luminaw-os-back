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
  Select,
  Text,
  TextLink,
} from '@lumina-w/w-ui';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Product, ToolLink } from '../types/api';

export function ToolsPage() {
  const { auth } = useAuth();
  const { t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_crm);

  const [items, setItems] = useState<ToolLink[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [purpose, setPurpose] = useState('');
  const [productId, setProductId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<'invalidTool' | 'saveError' | null>(null);

  useEffect(() => {
    const request = new AbortController();
    const options = { signal: request.signal };
    Promise.all([
      apiRequest<ToolLink[]>('/api/v1/tools/', options),
      apiRequest<Product[]>('/api/v1/products/', options),
    ])
      .then(([tools, catalogProducts]) => {
        if (request.signal.aborted) return;
        setItems(tools);
        setProducts(catalogProducts);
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
    name.trim() &&
    purpose.trim() &&
    /^https?:\/\/[^\s.]+(?:\.[^\s.]+)+(?:[/:?#][^\s]*)?$/i.test(url.trim()),
  );

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (submitting || !canSubmitCreate) return;
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest<ToolLink>('/api/v1/tools/', {
        method: 'POST',
        body: JSON.stringify({
          name,
          url,
          purpose,
          product: productId ? Number(productId) : null,
        }),
      });
      setName('');
      setUrl('');
      setPurpose('');
      setProductId('');
      setShowForm(false);
      setLoadFailed(false);
      setLoading(true);
      setRevision((previous) => previous + 1);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? 'invalidTool' : 'saveError');
    } finally {
      setSubmitting(false);
    }
  }

  const productOptions = [
    { value: '', label: t.tools.noProduct },
    ...products.map((product) => ({ value: String(product.id), label: product.name })),
  ];

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-center justify-end gap-(--w-space-4)">
        {canEdit && (
          <Button
            type="button"
            variant="secondary"
            icon="plus"
            disabled={submitting}
            disabledReason={t.tools.saving}
            aria-expanded={showForm}
            onClick={() => setShowForm(true)}
          >
            {t.tools.add}
          </Button>
        )}
      </div>

      {canEdit && (
        <Dialog
          className="m-auto"
          open={showForm}
          title={
            <Text as="span" variant="heading-sm">
              {t.tools.add}
            </Text>
          }
          onClose={() => setShowForm(false)}
        >
          <form className="w-form-layout mt-(--w-space-4)" onSubmit={handleCreate}>
            <Text tone="secondary">{t.tools.addDescription}</Text>
            <div className="w-form-layout__fields">
              {error && <Notice tone="danger">{t.tools[error]}</Notice>}
              <div className="grid gap-(--w-space-4) sm:grid-cols-2">
                <Field label={t.tools.name} required>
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
                <Field label={t.tools.url} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="url"
                      type="url"
                      value={url}
                      onChange={(event) => setUrl(event.target.value)}
                    />
                  )}
                </Field>
                <Field label={t.tools.purpose} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="purpose"
                      value={purpose}
                      onChange={(event) => setPurpose(event.target.value)}
                    />
                  )}
                </Field>
                <Field label={t.tools.product}>
                  {(control) => (
                    <Select
                      {...control}
                      name="product"
                      options={productOptions}
                      emptyText={t.tools.noProduct}
                      value={productId}
                      onValueChange={setProductId}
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
                loadingLabel={t.tools.saving}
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
        <Notice tone="danger">{t.tools.loadError}</Notice>
      ) : items.length === 0 ? (
        <EmptyState title={t.common.empty} />
      ) : (
        <div className="grid gap-(--w-space-4) sm:grid-cols-2 xl:grid-cols-3">
          {items.map((tool) => (
            <Card
              key={tool.id}
              className="flex min-w-0 flex-col items-start justify-between gap-(--w-space-3) wrap-anywhere"
            >
              <div className="grid w-full gap-(--w-space-2)">
                <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                  <Heading level={2} variant="heading-xs">
                    {tool.name}
                  </Heading>
                  {tool.product_name && <Badge>{tool.product_name}</Badge>}
                </div>
                <Text variant="body-sm" tone="secondary">
                  {tool.purpose}
                </Text>
              </div>
              <TextLink
                href={tool.url}
                external
                aria-label={`${t.common.openExternal} ${tool.name}`}
              >
                {t.common.openExternal}
              </TextLink>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
