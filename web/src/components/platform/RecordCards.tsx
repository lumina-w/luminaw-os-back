import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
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
  Textarea,
} from '@lumina-w/w-ui';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useQueuedNotice } from '../../hooks/useQueuedNotice';
import { apiRequest } from '../../lib/api';
import { apiMessage } from '../../lib/work';
import { LoadingPage } from '../layout/LoadingPage';

export interface FieldSpec {
  name: string;
  label: string;
  kind?: 'text' | 'url' | 'number' | 'date' | 'datetime-local' | 'textarea' | 'select';
  options?: { value: string; label: string }[];
  required?: boolean;
  helper?: string;
  max?: number;
  /** Sent as a number or null (ids, amounts) instead of a string. */
  numeric?: boolean;
}

type Values = Record<string, string>;

function toPayload(fields: FieldSpec[], values: Values) {
  return Object.fromEntries(
    fields.map((field) => {
      const raw = values[field.name] ?? '';
      if (field.numeric) return [field.name, raw === '' ? null : Number(raw)];
      if (field.kind === 'date' || field.kind === 'datetime-local')
        return [field.name, raw || null];
      return [field.name, raw];
    }),
  );
}

/** A create form from a field list, in a w-ui Dialog. */
export function RecordForm({
  open,
  title,
  fields,
  url,
  initial,
  submitLabel,
  method = 'POST',
  extra,
  onClose,
  onSaved,
}: {
  open: boolean;
  title: string;
  fields: FieldSpec[];
  url: string;
  initial?: Values;
  submitLabel?: string;
  /** PATCH edits an existing record with the same field list. */
  method?: 'POST' | 'PATCH';
  /** Fixed values sent with the fields. */
  extra?: Record<string, unknown>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const queued = useQueuedNotice();
  const [values, setValues] = useState<Values>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(initial ?? {});
      setError(null);
    }
  }, [open, initial]);

  const ready = fields.every((field) => !field.required || (values[field.name] ?? '').trim());

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest(url, {
        method,
        body: JSON.stringify({ ...extra, ...toPayload(fields, values) }),
      });
      onSaved();
      onClose();
    } catch (err) {
      if (queued(err)) {
        onSaved();
        onClose();
      } else setError(apiMessage(err, t.work.saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      className="m-auto"
      open={open}
      title={
        <Text as="span" variant="heading-sm">
          {title}
        </Text>
      }
      onClose={onClose}
    >
      <form className="w-form-layout mt-(--w-space-4)" onSubmit={submit}>
        <div className="w-form-layout__fields">
          {error && <Notice tone="danger">{error}</Notice>}
          {fields.map((field) => (
            <Field
              key={field.name}
              label={field.label}
              required={field.required}
              helper={field.helper}
            >
              {(control) =>
                field.kind === 'select' ? (
                  <Select
                    {...control}
                    name={field.name}
                    options={field.options ?? []}
                    emptyText={t.common.noOptions}
                    value={values[field.name] ?? ''}
                    onValueChange={(next) => setValues({ ...values, [field.name]: next })}
                  />
                ) : field.kind === 'textarea' ? (
                  <Textarea
                    {...control}
                    name={field.name}
                    value={values[field.name] ?? ''}
                    onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
                  />
                ) : (
                  <Input
                    {...control}
                    name={field.name}
                    type={field.kind ?? 'text'}
                    maxLength={field.max}
                    step={field.kind === 'number' ? '0.01' : undefined}
                    value={values[field.name] ?? ''}
                    onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
                  />
                )
              }
            </Field>
          ))}
        </div>
        <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
          <Button type="button" variant="secondary" icon="x" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button
            type="submit"
            icon="check"
            disabled={!ready}
            disabledReason={t.common.completeFields}
            loading={saving}
            loadingLabel={t.work.saving}
          >
            {submitLabel ?? t.common.create}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Loads a list, renders each item as a card and, for the owner, offers the create form. */
export function RecordCards<T extends { id: number | null }>({
  url,
  createUrl,
  createLabel,
  fields,
  emptyText,
  render,
  toolbar,
  filter,
  initial,
  revision = 0,
  canCreate,
  onCreated,
}: {
  url: string;
  createUrl?: string;
  createLabel?: string;
  fields?: FieldSpec[];
  emptyText: string;
  render: (item: T, reload: () => void) => { title: ReactNode; badge?: ReactNode; body: ReactNode };
  toolbar?: ReactNode;
  filter?: (item: T) => boolean;
  initial?: Values;
  revision?: number;
  /** Overrides the owner-only default, for collaborators who may request changes. */
  canCreate?: boolean;
  /** Called after the create form saved, for pages whose other parts depend on this list. */
  onCreated?: () => void;
}) {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const owner = canCreate ?? auth.user?.role === 'owner';
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [local, setLocal] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    setLoading(true);
    setFailed(false);
    apiRequest<T[]>(url, { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setItems(data);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [url, local, revision]);

  const reload = () => setLocal((previous) => previous + 1);
  const shown = filter ? items.filter(filter) : items;

  return (
    <div className="grid gap-(--w-space-6)">
      {(toolbar || (owner && createUrl && fields)) && (
        <div className="flex flex-wrap items-end justify-end gap-(--w-space-4)">
          {toolbar}
          {owner && createUrl && fields && (
            <Button type="button" variant="secondary" icon="plus" onClick={() => setOpen(true)}>
              {createLabel}
            </Button>
          )}
        </div>
      )}
      {createUrl && fields && (
        <RecordForm
          open={open}
          title={createLabel ?? ''}
          fields={fields}
          url={createUrl}
          initial={initial}
          onClose={() => setOpen(false)}
          onSaved={() => {
            reload();
            onCreated?.();
          }}
        />
      )}
      {loading ? (
        <LoadingPage />
      ) : failed ? (
        <Notice tone="danger">{t.work.loadError}</Notice>
      ) : shown.length === 0 ? (
        <EmptyState title={emptyText} />
      ) : (
        <div className="grid gap-(--w-space-4) lg:grid-cols-2">
          {shown.map((item, index) => {
            const view = render(item, reload);
            return (
              <Card
                key={item.id ?? `row-${index}`}
                className="grid min-w-0 gap-(--w-space-3) wrap-anywhere"
              >
                <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                  <Heading level={2} variant="heading-xs">
                    {view.title}
                  </Heading>
                  {view.badge}
                </div>
                {view.body}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
