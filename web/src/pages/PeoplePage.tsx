import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Dialog,
  EmptyState,
  Field,
  Heading,
  Input,
  Notice,
  StatusBadge,
  Text,
} from '@lumina-w/w-ui';
import { GrantsFields } from '../components/people/GrantsFields';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../lib/api';
import { errorMessage, onlyNameCharacters } from '../components/profile/profileFields';
import { useWorkOptions } from '../lib/work';
import type { AccountStatus, Grants, InvitableRole, Person, Product } from '../types/api';

const STATUS_TONES: Record<
  NonNullable<AccountStatus>,
  'success' | 'warning' | 'danger' | 'neutral' | 'info'
> = {
  owner: 'info',
  active: 'success',
  pending: 'warning',
  rejected: 'danger',
  suspended: 'neutral',
};

type Transition = 'approve' | 'reject' | 'suspend' | 'reactivate';

/** Owner-only decisions per account state, as the API allows them. */
const TRANSITIONS: Partial<Record<NonNullable<AccountStatus>, Transition[]>> = {
  pending: ['approve', 'reject'],
  active: ['suspend'],
  suspended: ['reactivate'],
};

export function PeoplePage() {
  const { t } = useLanguage();
  const p = t.people;

  const [people, setPeople] = useState<Person[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const { catalog } = useWorkOptions();
  const [revision, setRevision] = useState(0);
  const [editing, setEditing] = useState<Person | null>(null);
  const [grants, setGrants] = useState<Grants | null>(null);
  const [names, setNames] = useState({ full_name: '', job_title: '' });
  const [departments, setDepartments] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const { notify } = useToast();

  useEffect(() => {
    const request = new AbortController();
    const options = { signal: request.signal };
    Promise.all([
      apiRequest<Person[]>('/api/v1/people/', options),
      apiRequest<Product[]>('/api/v1/products/', options),
    ])
      .then(([list, catalog]) => {
        if (request.signal.aborted) return;
        setPeople(list);
        setProducts(catalog);
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadFailed(true);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [revision]);

  function reload() {
    setLoading(true);
    setRevision((previous) => previous + 1);
  }

  async function transition(person: Person, change: Transition) {
    try {
      await apiRequest(`/api/v1/people/${person.id}/${change}/`, { method: 'POST', body: '{}' });
      reload();
    } catch {
      notify('danger', t.profile.errorTitle, p.actionError);
    }
  }

  function openEdit(person: Person) {
    setEditing(person);
    setNames({
      full_name: [person.first_name, person.last_name].filter(Boolean).join(' '),
      job_title: person.job_title ?? '',
    });
    setDepartments(person.departments ?? []);
    setGrants({
      role: person.role as InvitableRole,
      products: person.products ?? [],
      sections: person.sections ?? [],
      can_request_changes: person.can_request_changes,
    });
  }

  async function save() {
    if (!editing || !grants || saving) return;
    setSaving(true);
    try {
      await apiRequest(`/api/v1/people/${editing.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...grants,
          full_name: names.full_name.trim().replace(/\s+/g, ' '),
          job_title: names.job_title.trim(),
          departments,
        }),
      });
      setEditing(null);
      notify('success', t.profile.savedTitle, t.profile.saved);
      reload();
    } catch (err) {
      notify('danger', t.profile.errorTitle, errorMessage(err, p.actionError));
    } finally {
      setSaving(false);
    }
  }

  const productNames = (ids: number[] | null) =>
    ids === null
      ? [p.allProducts]
      : products.filter((product) => ids.includes(product.id)).map((product) => product.name);

  if (loading) return <LoadingPage />;
  if (loadFailed) return <Notice tone="danger">{p.loadError}</Notice>;

  return (
    <div className="grid gap-(--w-space-6)">
      <Dialog
        className="m-auto w-full max-w-(--w-breakpoint-md)"
        open={editing !== null}
        title={
          <Text as="span" variant="heading-sm">
            {p.editTitle.replace('{name}', editing?.full_name ?? '')}
          </Text>
        }
        onClose={() => setEditing(null)}
      >
        {grants && (
          <div className="w-form-layout mt-(--w-space-4)">
            <div className="w-form-layout__fields">
              <div className="grid gap-(--w-space-4) sm:grid-cols-2">
                <Field label={t.profile.fullName} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="full_name"
                      autoComplete="name"
                      maxLength={301}
                      value={names.full_name}
                      onChange={(event) =>
                        setNames({ ...names, full_name: onlyNameCharacters(event.target.value) })
                      }
                    />
                  )}
                </Field>
                <Field label={t.profile.jobTitle} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="job_title"
                      maxLength={120}
                      value={names.job_title}
                      onChange={(event) => setNames({ ...names, job_title: event.target.value })}
                    />
                  )}
                </Field>
                <Field label={t.profile.username} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="username"
                      value={editing?.username ?? ''}
                      disabled
                      disabledReason={p.identityFromName}
                      readOnly
                    />
                  )}
                </Field>
                <Field label={t.profile.email} required>
                  {(control) => (
                    <Input
                      {...control}
                      name="email"
                      value={editing?.email ?? ''}
                      disabled
                      disabledReason={p.identityFromName}
                      readOnly
                    />
                  )}
                </Field>
              </div>
              <fieldset className="grid gap-(--w-space-2)">
                <legend>
                  <Text as="span" variant="label-md">
                    {t.profile.departments}
                  </Text>
                </legend>
                <div className="flex flex-wrap gap-(--w-space-4)">
                  {(catalog?.departments ?? []).map((item) => (
                    <Checkbox
                      key={item.value}
                      name={`department-${item.value}`}
                      checked={departments.includes(item.value)}
                      onChange={(event) =>
                        setDepartments(
                          event.target.checked
                            ? [...departments, item.value]
                            : departments.filter((value) => value !== item.value),
                        )
                      }
                    >
                      {t.work.departments[item.value] ?? item.label}
                    </Checkbox>
                  ))}
                </div>
              </fieldset>
              <GrantsFields value={grants} products={products} onChange={setGrants} />
            </div>
            <div className="flex flex-wrap justify-end gap-(--w-space-3)">
              <Button type="button" variant="secondary" icon="x" onClick={() => setEditing(null)}>
                {t.common.cancel}
              </Button>
              <Button
                type="button"
                icon="check"
                disabled={
                  grants.sections.length === 0 ||
                  names.full_name.trim().split(/\s+/).length < 2 ||
                  !names.job_title.trim()
                }
                disabledReason={t.common.completeFields}
                loading={saving}
                loadingLabel={p.saving}
                onClick={() => void save()}
              >
                {t.common.save}
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {people.length === 0 ? (
        <EmptyState title={t.common.empty} />
      ) : (
        <div className="grid gap-(--w-space-4) sm:grid-cols-2 xl:grid-cols-3">
          {people.map((person) => (
            <Card key={person.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  {person.full_name}
                </Heading>
                {person.status && (
                  <StatusBadge tone={STATUS_TONES[person.status]}>
                    {p.statuses[person.status]}
                  </StatusBadge>
                )}
              </div>
              <Text variant="body-sm" tone="secondary">
                {person.email}
              </Text>
              <div className="flex flex-wrap gap-(--w-space-2)">
                {person.kind === 'agent' && <Badge>{t.agents.agentBadge}</Badge>}
                <Badge>{t.profile.roles[person.role ?? 'user']}</Badge>
                {productNames(person.products).map((name) => (
                  <Badge key={name}>{name}</Badge>
                ))}
              </div>
              {person.sections && (
                <Text variant="caption" tone="secondary">
                  {person.sections.map((section) => p.sectionNames[section]).join(', ')}
                  {person.can_request_changes && `. ${p.canRequestChanges}`}
                </Text>
              )}
              {(person.departments ?? []).length > 0 && (
                <Text variant="caption" tone="secondary">
                  {person.departments.map((value) => t.work.departments[value] ?? value).join(', ')}
                </Text>
              )}
              {person.kind !== 'agent' && !person.mfa_enrolled && (
                <Text variant="caption" tone="secondary">
                  {p.noMfa}
                </Text>
              )}
              {person.status !== 'owner' && (
                <div
                  className="flex flex-wrap gap-(--w-space-2)"
                  role="group"
                  aria-label={t.common.actions}
                >
                  {person.status !== 'rejected' && (
                    <Button
                      type="button"
                      size="compact"
                      variant="ghost"
                      icon="pencil-simple"
                      aria-label={`${t.common.edit} ${person.full_name}`}
                      onClick={() => openEdit(person)}
                    >
                      {t.common.edit}
                    </Button>
                  )}
                  {(TRANSITIONS[person.status ?? 'active'] ?? []).map((change) => (
                    <Button
                      key={change}
                      type="button"
                      size="compact"
                      variant={change === 'approve' ? 'primary' : 'secondary'}
                      icon={change === 'approve' || change === 'reactivate' ? 'check' : 'x'}
                      aria-label={`${p.transitions[change]} ${person.full_name}`}
                      onClick={() => void transition(person, change)}
                    >
                      {p.transitions[change]}
                    </Button>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
