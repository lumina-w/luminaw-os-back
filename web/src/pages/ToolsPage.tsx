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
  Select,
  Spinner,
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

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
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
      <div className="flex flex-wrap items-center justify-between gap-(--w-space-4)">
        <PageIntro title={t.tools.title} variant="heading-lg" />
        {canEdit && (
          <Button
            type="button"
            variant={showForm ? 'secondary' : 'primary'}
            icon={showForm ? 'x' : 'plus'}
            disabled={submitting}
            disabledReason={t.tools.saving}
            aria-expanded={showForm}
            onClick={() => setShowForm((open) => !open)}
          >
            {showForm ? t.common.cancel : t.tools.add}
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
            pendingLabel={t.tools.saving}
          >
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
          </Form>
        </Card>
      )}

      {loading ? (
        <Spinner label={t.common.loading} />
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
