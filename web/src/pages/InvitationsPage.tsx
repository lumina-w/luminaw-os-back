import { useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  Code,
  Dialog,
  EmptyState,
  Field,
  Figure,
  Heading,
  Input,
  Notice,
  StatusBadge,
  Text,
} from '@lumina-w/w-ui';
import { DEFAULT_SECTIONS, GrantsFields } from '../components/people/GrantsFields';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Grants, Invitation, IssuedInvitation, Product } from '../types/api';

const STATE_TONES = {
  pending: 'warning',
  accepted: 'success',
  revoked: 'neutral',
  expired: 'neutral',
} as const;

const emptyGrants: Grants = {
  role: 'development',
  products: [],
  sections: DEFAULT_SECTIONS.development,
  can_request_changes: false,
};

export function InvitationsPage() {
  const { locale, t } = useLanguage();
  const p = t.people;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

  const [items, setItems] = useState<Invitation[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState('');
  const [days, setDays] = useState('7');
  const [grants, setGrants] = useState<Grants>(emptyGrants);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedInvitation | null>(null);
  const [actionError, setActionError] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    const options = { signal: request.signal };
    Promise.all([
      apiRequest<Invitation[]>('/api/v1/invitations/', options),
      apiRequest<Product[]>('/api/v1/products/', options),
    ])
      .then(([invitations, catalog]) => {
        if (request.signal.aborted) return;
        setItems(invitations);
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

  function openForm() {
    setEmail('');
    setDays('7');
    setGrants(emptyGrants);
    setError(null);
    setShowForm(true);
  }

  const canSubmit =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    grants.sections.length > 0 &&
    Number(days) >= 1 &&
    Number(days) <= 30;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await apiRequest<IssuedInvitation>('/api/v1/invitations/', {
        method: 'POST',
        body: JSON.stringify({ ...grants, email: email.trim(), expires_in_days: Number(days) }),
      });
      setShowForm(false);
      setIssued(created);
      reload();
    } catch (err) {
      const detail =
        err instanceof ApiError &&
        err.status === 400 &&
        err.payload &&
        typeof err.payload === 'object'
          ? Object.values(err.payload as Record<string, string[] | string>).flat()[0]
          : null;
      setError(typeof detail === 'string' ? detail : p.inviteError);
    } finally {
      setSubmitting(false);
    }
  }

  async function revoke(invitation: Invitation) {
    setActionError(false);
    try {
      await apiRequest(`/api/v1/invitations/${invitation.id}/revoke/`, {
        method: 'POST',
        body: '{}',
      });
      reload();
    } catch {
      setActionError(true);
    }
  }

  const productNames = (ids: number[]) =>
    products.filter((product) => ids.includes(product.id)).map((product) => product.name);

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-center justify-end gap-(--w-space-4)">
        <Button type="button" variant="secondary" icon="plus" onClick={openForm}>
          {p.invite}
        </Button>
      </div>
      {actionError && <Notice tone="danger">{p.actionError}</Notice>}

      <Dialog
        className="m-auto"
        open={showForm}
        title={
          <Text as="span" variant="heading-sm">
            {p.inviteTitle}
          </Text>
        }
        onClose={() => setShowForm(false)}
      >
        <form className="w-form-layout mt-(--w-space-4)" onSubmit={handleSubmit}>
          <Text tone="secondary">{p.inviteDescription}</Text>
          <div className="w-form-layout__fields">
            {error && <Notice tone="danger">{error}</Notice>}
            <div className="grid gap-(--w-space-4) sm:grid-cols-2">
              <Field label={t.auth.email} required>
                {(control) => (
                  <Input
                    {...control}
                    name="email"
                    type="email"
                    maxLength={254}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                )}
              </Field>
              <Field label={p.expiresInDays} required>
                {(control) => (
                  <Input
                    {...control}
                    name="expires_in_days"
                    type="number"
                    min={1}
                    max={30}
                    value={days}
                    onChange={(event) => setDays(event.target.value)}
                  />
                )}
              </Field>
            </div>
            <GrantsFields value={grants} products={products} onChange={setGrants} />
          </div>
          <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
            <Button type="button" variant="secondary" icon="x" onClick={() => setShowForm(false)}>
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              icon="envelope"
              disabled={!canSubmit}
              disabledReason={t.common.completeFields}
              loading={submitting}
              loadingLabel={p.inviting}
            >
              {p.invite}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        className="m-auto"
        open={issued !== null}
        title={
          <Text as="span" variant="heading-sm">
            {p.linkTitle}
          </Text>
        }
        onClose={() => setIssued(null)}
      >
        {issued && (
          <div className="grid justify-items-center gap-(--w-space-4) pt-(--w-space-4)">
            <Notice tone="warning">{p.linkOnce}</Notice>
            <Figure
              className="w-full bg-(--w-palette-white) sm:w-1/2"
              src={`data:image/svg+xml,${encodeURIComponent(issued.qr_svg)}`}
              alt={p.qrAlt.replace('{email}', issued.email)}
              ratio="1/1"
              loading="eager"
            />
            <Text className="min-w-0 break-all">
              <Code>{issued.invite_url}</Code>
            </Text>
            <Button
              type="button"
              icon="copy"
              onClick={() => void navigator.clipboard?.writeText(issued.invite_url)}
            >
              {p.copyLink}
            </Button>
          </div>
        )}
      </Dialog>

      {loading ? (
        <LoadingPage />
      ) : loadFailed ? (
        <Notice tone="danger">{p.loadError}</Notice>
      ) : items.length === 0 ? (
        <EmptyState title={p.noInvitations} />
      ) : (
        <div className="grid gap-(--w-space-4) sm:grid-cols-2 xl:grid-cols-3">
          {items.map((invitation) => (
            <Card key={invitation.id} className="grid min-w-0 gap-(--w-space-3) wrap-anywhere">
              <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                <Heading level={2} variant="heading-xs">
                  {invitation.email}
                </Heading>
                <StatusBadge tone={STATE_TONES[invitation.state]}>
                  {p.invitationStates[invitation.state]}
                </StatusBadge>
              </div>
              <div className="flex flex-wrap gap-(--w-space-2)">
                <Badge>{t.profile.roles[invitation.role]}</Badge>
                {productNames(invitation.products).map((name) => (
                  <Badge key={name}>{name}</Badge>
                ))}
              </div>
              <Text variant="caption" tone="secondary">
                {p.invitedBy
                  .replace('{name}', invitation.created_by_name)
                  .replace('{date}', dates.format(new Date(invitation.created_at)))
                  .replace('{expires}', dates.format(new Date(invitation.expires_at)))}
              </Text>
              {invitation.state === 'pending' && (
                <div>
                  <Button
                    type="button"
                    size="compact"
                    variant="ghost"
                    icon="x"
                    onClick={() => void revoke(invitation)}
                  >
                    {p.revoke}
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
