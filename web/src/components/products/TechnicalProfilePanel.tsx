import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  Badge,
  Button,
  Card,
  Code,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Field,
  Heading,
  Input,
  Notice,
  Row,
  Select,
  Text,
  TextLink,
} from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import { ApiError, apiRequest } from '../../lib/api';
import { ResponsiveTabs } from '../layout/ResponsiveTabs';
import type {
  CatalogTechnical,
  TechnicalEnvironment,
  TechnicalRepository,
  TechnicalStackItem,
  TechnicalSurface,
} from '../../types/api';

type ListKey = 'surfaces' | 'repositories' | 'stack';
type Rows = {
  surfaces: TechnicalSurface[];
  repositories: TechnicalRepository[];
  stack: TechnicalStackItem[];
};
type Values = Record<string, string>;

interface FieldDef {
  name: string;
  label: string;
  kind?: 'text' | 'url' | 'number' | 'select';
  options?: { value: string; label: string }[];
  required?: boolean;
  helper?: string;
  max?: number;
}

const ENVIRONMENTS: TechnicalEnvironment[] = ['prod', 'stg', 'dev', 'local'];
const CODE = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
const URL_PATTERN = /^https?:\/\/\S+$/i;

function options(map: Record<string, string>) {
  return Object.entries(map).map(([value, label]) => ({ value, label }));
}

function toValues(row: object | null): Values {
  if (!row) return {};
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, value === null ? '' : String(value)]),
  );
}

function toRow<T>(fields: FieldDef[], values: Values): T {
  return Object.fromEntries(
    fields.map((field) => {
      const raw = (values[field.name] ?? '').trim();
      if (field.kind === 'number') return [field.name, raw === '' ? null : Number(raw)];
      if (!field.required && raw === '') return [field.name, null];
      return [field.name, raw];
    }),
  ) as T;
}

function producerErrors(err: ApiError): string | null {
  const payload = err.payload as { errors?: unknown } | undefined;
  const errors = payload?.errors;
  if (!errors || typeof errors !== 'object') return null;
  const lines = Object.entries(errors as Record<string, unknown>).map(([field, value]) => {
    const message = Array.isArray(value) ? value.join(' ') : String(value);
    return `${field}: ${message}`;
  });
  return lines.length ? lines.join(' · ') : null;
}

function RowDialog({
  open,
  title,
  fields,
  initial,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  fields: FieldDef[];
  initial: Values;
  onClose: () => void;
  /** Resolves to an error message, or null once saved. */
  onSubmit: (values: Values) => Promise<string | null>;
}) {
  const { t } = useLanguage();
  const c = t.technical;
  const [values, setValues] = useState<Values>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(initial);
      setError(null);
    }
  }, [open, initial]);

  const valid = fields.every((field) => {
    const value = (values[field.name] ?? '').trim();
    if (field.required && !value) return false;
    if (!value) return true;
    if (field.name === 'code') return CODE.test(value);
    if (field.kind === 'url') return URL_PATTERN.test(value);
    if (field.kind === 'number') return /^\d+$/.test(value) && Number(value) <= 65535;
    return true;
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    const message = await onSubmit(values);
    setSaving(false);
    if (message) setError(message);
    else onClose();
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
                ) : (
                  <Input
                    {...control}
                    name={field.name}
                    type={
                      field.kind === 'number' ? 'number' : field.kind === 'url' ? 'url' : 'text'
                    }
                    maxLength={field.max}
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
            disabled={!valid}
            disabledReason={t.common.completeFields}
            loading={saving}
            loadingLabel={c.saving}
          >
            {t.common.save}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/**
 * A product's technical profile, owned by the producer (mikairo-back ADR 0017): its surfaces
 * per environment, its repositories and its stack. The owner edits each list; every save
 * sends the whole list through `PATCH /api/v1/products/<id>/technical/` and shows the
 * producer's answer.
 */
export function TechnicalProfilePanel({
  productId,
  technical: initial,
  canEdit,
}: {
  productId: number;
  technical: CatalogTechnical | null;
  canEdit: boolean;
}) {
  const { t, locale } = useLanguage();
  const c = t.technical;
  const f = c.fields;
  const [technical, setTechnical] = useState(initial);
  const [editing, setEditing] = useState<{
    list: ListKey;
    index: number | null;
    initial: Values;
  } | null>(null);
  const [deleting, setDeleting] = useState<{ list: ListKey; index: number; name: string } | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => setTechnical(initial), [initial]);

  if (!technical) return <EmptyState title={c.noTechnical} />;

  const repositoryOptions = [
    { value: '', label: c.none },
    ...technical.repositories.map((repository) => ({
      value: repository.code,
      label: repository.name,
    })),
  ];
  const fields: Record<ListKey, FieldDef[]> = {
    surfaces: [
      { name: 'code', label: f.code, required: true, helper: c.codeHelper, max: 60 },
      { name: 'label', label: f.label, required: true, max: 120 },
      { name: 'url', label: f.url, kind: 'url', required: true },
      {
        name: 'environment',
        label: f.environment,
        kind: 'select',
        required: true,
        options: options(c.environmentNames),
      },
      {
        name: 'kind',
        label: f.kind,
        kind: 'select',
        required: true,
        options: options(c.surfaceKinds),
      },
      {
        name: 'provider',
        label: f.provider,
        kind: 'select',
        options: [{ value: '', label: c.none }, ...options(c.providers)],
      },
      { name: 'service', label: f.service, max: 120 },
      { name: 'internal_port', label: f.internalPort, kind: 'number' },
      { name: 'health_url', label: f.healthUrl, kind: 'url' },
      { name: 'repository', label: f.repository, kind: 'select', options: repositoryOptions },
    ],
    repositories: [
      { name: 'code', label: f.code, required: true, helper: c.codeHelper, max: 60 },
      { name: 'name', label: f.name, required: true, max: 140 },
      { name: 'role', label: f.role, kind: 'select', required: true, options: options(c.roles) },
      { name: 'url', label: f.url, kind: 'url', required: true },
      { name: 'default_branch', label: f.defaultBranch, max: 100 },
      { name: 'description', label: f.description, max: 500 },
    ],
    stack: [
      { name: 'code', label: f.code, required: true, helper: c.codeHelper, max: 60 },
      { name: 'name', label: f.name, required: true, max: 120 },
      { name: 'layer', label: f.layer, kind: 'select', required: true, options: options(c.layers) },
      {
        name: 'category',
        label: f.category,
        kind: 'select',
        required: true,
        options: options(c.categories),
      },
      { name: 'version', label: f.version, max: 40 },
      { name: 'url', label: f.url, kind: 'url' },
      { name: 'repository', label: f.repository, kind: 'select', options: repositoryOptions },
    ],
  };
  const titles: Record<ListKey, { add: string; edit: string }> = {
    surfaces: { add: c.addSurface, edit: c.editSurface },
    repositories: { add: c.addRepository, edit: c.editRepository },
    stack: { add: c.addStackItem, edit: c.editStackItem },
  };

  async function save<K extends ListKey>(list: K, rows: Rows[K]): Promise<string | null> {
    try {
      const answer = await apiRequest<CatalogTechnical>(
        `/api/v1/products/${productId}/technical/`,
        { method: 'PATCH', body: JSON.stringify({ [list]: rows }) },
      );
      setTechnical(answer);
      setSaved(true);
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) return c.conflict;
      if (err instanceof ApiError && err.status === 400) {
        const details = producerErrors(err);
        return details ? `${c.rejected} ${details}` : c.rejected;
      }
      return c.saveError;
    }
  }

  function submitRow(values: Values): Promise<string | null> {
    if (!editing || !technical) return Promise.resolve(null);
    const { list, index } = editing;
    const current = technical[list] as { code: string }[];
    const code = (values.code ?? '').trim();
    if (current.some((row, position) => row.code === code && position !== index))
      return Promise.resolve(c.duplicateCode);
    const row = toRow<{ code: string }>(fields[list], values);
    const rows =
      index === null
        ? [...current, row]
        : current.map((existing, position) => (position === index ? row : existing));
    return save(list, rows as Rows[typeof list]);
  }

  async function confirmDelete() {
    if (!deleting || !technical) return;
    setRemoving(true);
    setDeleteError(null);
    const rows = (technical[deleting.list] as unknown[]).filter(
      (_, position) => position !== deleting.index,
    );
    const message = await save(deleting.list, rows as Rows[typeof deleting.list]);
    setRemoving(false);
    if (message) setDeleteError(message);
    else setDeleting(null);
  }

  const rowActions = (list: ListKey, index: number, name: string, url: string | null) => (
    <div className="flex flex-wrap items-center gap-(--w-space-2)">
      {url && (
        <TextLink href={url} external aria-label={`${t.common.openExternal} ${name}`}>
          {t.common.openExternal}
        </TextLink>
      )}
      {canEdit && (
        <div className="flex gap-(--w-space-2)" role="group" aria-label={t.common.actions}>
          <Button
            type="button"
            variant="ghost"
            size="compact"
            icon="pencil-simple"
            aria-label={`${t.common.edit} ${name}`}
            onClick={() => {
              setSaved(false);
              setEditing({ list, index, initial: toValues(technical[list][index]) });
            }}
          >
            {t.common.edit}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="compact"
            icon="trash"
            tone="danger"
            aria-label={`${t.common.delete} ${name}`}
            onClick={() => {
              setSaved(false);
              setDeleteError(null);
              setDeleting({ list, index, name });
            }}
          >
            {t.common.delete}
          </Button>
        </div>
      )}
    </div>
  );

  const addButton = (list: ListKey, preset: Values = {}) =>
    canEdit && (
      <div className="flex justify-end">
        <Button
          type="button"
          variant="secondary"
          icon="plus"
          onClick={() => {
            setSaved(false);
            setEditing({ list, index: null, initial: preset });
          }}
        >
          {titles[list].add}
        </Button>
      </div>
    );

  const section = (key: string, title: string, body: ReactNode) => (
    <section key={key} className="grid gap-(--w-space-2)">
      <Heading level={3} variant="label-md">
        {title}
      </Heading>
      {body}
    </section>
  );

  const indexed = <T,>(rows: T[]) => rows.map((row, index) => ({ row, index }));
  const environments = ENVIRONMENTS.filter((environment) =>
    technical.surfaces.some((surface) => surface.environment === environment),
  );
  const updatedAt = technical.updated_at
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(technical.updated_at),
      )
    : null;

  const items = [
    {
      value: 'environments',
      label: c.environments,
      icon: 'globe' as const,
      content: (
        <div className="grid gap-(--w-space-5)">
          {addButton('surfaces', { environment: 'prod' })}
          {environments.length === 0 ? (
            <EmptyState title={c.noSurfaces} />
          ) : (
            environments.map((environment) =>
              section(
                environment,
                c.environmentNames[environment],
                <ul>
                  {indexed(technical.surfaces)
                    .filter(({ row }) => row.environment === environment)
                    .map(({ row, index }) => (
                      <li key={row.code}>
                        <Row
                          label={row.label}
                          className="flex-wrap wrap-anywhere"
                          actions={rowActions('surfaces', index, row.label, row.url)}
                        >
                          <span className="flex flex-wrap items-center gap-(--w-space-2)">
                            <Badge>{c.surfaceKinds[row.kind]}</Badge>
                            {row.provider && <Badge>{c.providers[row.provider]}</Badge>}
                            {row.service && (
                              <Code>
                                {row.service}
                                {row.internal_port !== null ? `:${row.internal_port}` : ''}
                              </Code>
                            )}
                          </span>
                        </Row>
                      </li>
                    ))}
                </ul>,
              ),
            )
          )}
        </div>
      ),
    },
    {
      value: 'repositories',
      label: c.repositories,
      icon: 'logo-github' as const,
      content: (
        <div className="grid gap-(--w-space-5)">
          {addButton('repositories')}
          {technical.repositories.length === 0 ? (
            <EmptyState title={c.noRepositories} />
          ) : (
            <ul>
              {indexed(technical.repositories).map(({ row, index }) => (
                <li key={row.code}>
                  <Row
                    label={row.name}
                    className="flex-wrap wrap-anywhere"
                    actions={rowActions('repositories', index, row.name, row.url)}
                  >
                    <span className="flex flex-wrap items-center gap-(--w-space-2)">
                      <Badge>{c.roles[row.role]}</Badge>
                      {row.default_branch && <Code>{row.default_branch}</Code>}
                      {row.description && <Text variant="body-sm">{row.description}</Text>}
                    </span>
                  </Row>
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
    },
    {
      value: 'stack',
      label: c.stack,
      icon: 'stack' as const,
      content: (
        <div className="grid gap-(--w-space-5)">
          {addButton('stack')}
          {technical.stack.length === 0 ? (
            <EmptyState title={c.noStack} />
          ) : (
            <ul>
              {indexed(technical.stack).map(({ row, index }) => (
                <li key={row.code}>
                  <Row
                    label={row.version ? `${row.name} ${row.version}` : row.name}
                    className="flex-wrap wrap-anywhere"
                    actions={rowActions('stack', index, row.name, row.url)}
                  >
                    <span className="flex flex-wrap items-center gap-(--w-space-2)">
                      <Badge>{c.layers[row.layer]}</Badge>
                      <Badge>{c.categories[row.category]}</Badge>
                    </span>
                  </Row>
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card className="grid gap-(--w-space-4) wrap-anywhere">
      <Text variant="caption" tone="secondary">
        {c.source}
        {updatedAt ? ` ${c.updatedAt}: ${updatedAt}.` : ''}
        {canEdit ? '' : ` ${c.ownerOnly}`}
      </Text>
      {saved && <Notice tone="success">{c.saved}</Notice>}
      <ResponsiveTabs items={items} label={c.sections} emptyText={t.common.noOptions} />
      {editing && (
        <RowDialog
          open
          title={editing.index === null ? titles[editing.list].add : titles[editing.list].edit}
          fields={fields[editing.list]}
          initial={editing.initial}
          onClose={() => setEditing(null)}
          onSubmit={submitRow}
        />
      )}
      <ConfirmDialog
        className="m-auto"
        open={deleting !== null}
        title={
          <Text as="span" variant="heading-sm">
            {t.common.deleteTitle}
          </Text>
        }
        tone="danger"
        loading={removing}
        loadingLabel={t.common.deleting}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        onClose={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      >
        <div className="grid gap-(--w-space-3)">
          {deleteError && <Notice tone="danger">{deleteError}</Notice>}
          <Text tone="secondary">
            {t.common.deleteConfirm.replace('{name}', deleting?.name ?? '')}
          </Text>
        </div>
      </ConfirmDialog>
    </Card>
  );
}
