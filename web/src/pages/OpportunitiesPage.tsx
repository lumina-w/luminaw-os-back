import { useEffect, useState, type FormEvent } from 'react';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Form,
  Heading,
  Input,
  Notice,
  PageIntro,
  Row,
  Select,
  Spinner,
  StatusBadge,
  Text,
} from '@lumina-w/w-ui';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Opportunity, Product, Service } from '../types/api';

export function OpportunitiesPage() {
  const { auth } = useAuth();
  const { locale, t } = useLanguage();
  const canEdit = Boolean(auth.user?.permissions.can_edit_crm);

  const [items, setItems] = useState<Opportunity[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);

  const [showCreate, setShowCreate] = useState(false);
  const [partyName, setPartyName] = useState('');
  const [interestKey, setInterestKey] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [followUpDate, setFollowUpDate] = useState(() => {
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${today.getFullYear()}-${month}-${day}`;
  });
  const [createError, setCreateError] = useState<
    'noInterests' | 'invalidOpportunity' | 'createError' | null
  >(null);

  const [winning, setWinning] = useState<Opportunity | null>(null);
  const [newClientName, setNewClientName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [winError, setWinError] = useState<'invalidWin' | 'winError' | null>(null);
  const [pending, setPending] = useState<'create' | 'win' | null>(null);

  useEffect(() => {
    const request = new AbortController();
    const options = { signal: request.signal };
    Promise.all([
      apiRequest<Opportunity[]>('/api/v1/opportunities/', options),
      apiRequest<Product[]>('/api/v1/products/', options),
      apiRequest<Service[]>('/api/v1/services/', options),
    ])
      .then(([opportunities, catalogProducts, catalogServices]) => {
        if (request.signal.aborted) return;
        setItems(opportunities);
        setProducts(catalogProducts);
        setServices(catalogServices);
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadFailed(true);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [revision]);

  const interests = [
    ...products.map(({ id, name }) => ({ value: `product:${id}`, label: name })),
    ...services.map(({ id, name }) => ({ value: `service:${id}`, label: name })),
  ];
  const interest = interests.some(({ value }) => value === interestKey)
    ? interestKey
    : (interests[0]?.value ?? '');

  function reload() {
    setLoading(true);
    setLoadFailed(false);
    setRevision((previous) => previous + 1);
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (!interest) {
      setCreateError('noInterests');
      return;
    }

    const [kind, id] = interest.split(':');
    setCreateError(null);
    setPending('create');
    try {
      await apiRequest<Opportunity>('/api/v1/opportunities/', {
        method: 'POST',
        body: JSON.stringify({
          party_name: partyName,
          product: kind === 'product' ? Number(id) : null,
          service: kind === 'service' ? Number(id) : null,
          stage: 'new',
          next_action: nextAction,
          follow_up_date: followUpDate,
        }),
      });
      setPartyName('');
      setNextAction('');
      setShowCreate(false);
      reload();
    } catch (error) {
      setCreateError(
        error instanceof ApiError && error.status === 400 ? 'invalidOpportunity' : 'createError',
      );
    } finally {
      setPending(null);
    }
  }

  function openWin(opportunity: Opportunity) {
    setNewClientName(opportunity.party_name);
    setContactName('');
    setEmail('');
    setWinError(null);
    setWinning(opportunity);
  }

  function closeWin() {
    if (pending !== 'win') setWinning(null);
  }

  async function handleWin(event: FormEvent) {
    event.preventDefault();
    if (!winning || pending) return;
    setWinError(null);
    setPending('win');
    try {
      await apiRequest<Opportunity>(`/api/v1/opportunities/${winning.id}/win/`, {
        method: 'POST',
        body: JSON.stringify({
          new_client_name: newClientName.trim() || winning.party_name,
          contact_name: contactName,
          email,
        }),
      });
      setWinning(null);
      reload();
    } catch (error) {
      setWinError(error instanceof ApiError && error.status === 400 ? 'invalidWin' : 'winError');
    } finally {
      setPending(null);
    }
  }

  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-center justify-between gap-(--w-space-4)">
        <PageIntro title={t.sales.title} variant="heading-lg" />
        {canEdit && (
          <Button
            type="button"
            variant={showCreate ? 'secondary' : 'primary'}
            icon={showCreate ? 'x' : 'plus'}
            disabled={pending === 'create'}
            disabledReason={t.sales.saving}
            aria-expanded={showCreate}
            onClick={() => setShowCreate((open) => !open)}
          >
            {showCreate ? t.common.cancel : t.sales.add}
          </Button>
        )}
      </div>

      {showCreate && canEdit && (
        <Card>
          <Form
            onSubmit={handleCreate}
            noValidate={false}
            submitLabel={t.common.save}
            pending={pending === 'create'}
            pendingLabel={t.sales.saving}
          >
            {createError && <Notice tone="danger">{t.sales[createError]}</Notice>}
            <div className="grid gap-(--w-space-4) sm:grid-cols-2">
              <Field label={t.sales.party} required>
                {(control) => (
                  <Input
                    {...control}
                    name="party_name"
                    maxLength={160}
                    value={partyName}
                    onChange={(event) => setPartyName(event.target.value)}
                  />
                )}
              </Field>
              <Field label={t.sales.interest} required>
                {(control) => (
                  <Select
                    {...control}
                    options={interests}
                    value={interest}
                    onValueChange={setInterestKey}
                    emptyText={t.sales.noInterests}
                    placeholder={t.sales.selectInterest}
                  />
                )}
              </Field>
              <Field label={t.sales.followUp} required>
                {(control) => (
                  <Input
                    {...control}
                    name="follow_up_date"
                    type="date"
                    value={followUpDate}
                    onChange={(event) => setFollowUpDate(event.target.value)}
                  />
                )}
              </Field>
              <Field label={t.sales.nextAction} required>
                {(control) => (
                  <Input
                    {...control}
                    name="next_action"
                    value={nextAction}
                    onChange={(event) => setNextAction(event.target.value)}
                  />
                )}
              </Field>
            </div>
          </Form>
        </Card>
      )}

      {canEdit && (
        <Dialog
          open={Boolean(winning)}
          title={`${t.sales.winTitle}: ${winning?.party_name ?? ''}`}
          onClose={closeWin}
          className="wrap-anywhere"
        >
          {winning && (
            <Form
              className="mt-(--w-space-4)"
              onSubmit={handleWin}
              noValidate={false}
              submitLabel={t.sales.markWon}
              pending={pending === 'win'}
              pendingLabel={t.sales.saving}
              cancel={
                <Button
                  type="button"
                  icon="x"
                  variant="ghost"
                  onClick={closeWin}
                  disabled={pending === 'win'}
                  disabledReason={t.sales.saving}
                >
                  {t.common.cancel}
                </Button>
              }
            >
              {winError && <Notice tone="danger">{t.sales[winError]}</Notice>}
              <Field label={t.sales.newClientName}>
                {(control) => (
                  <Input
                    {...control}
                    name="new_client_name"
                    maxLength={160}
                    value={newClientName}
                    onChange={(event) => setNewClientName(event.target.value)}
                  />
                )}
              </Field>
              <Field label={t.sales.contactName} required>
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
              <Field label={t.sales.contactEmail} required>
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
            </Form>
          )}
        </Dialog>
      )}

      {loading ? (
        <Spinner label={t.common.loading} />
      ) : loadFailed ? (
        <Notice tone="danger">{t.sales.loadError}</Notice>
      ) : items.length === 0 ? (
        <EmptyState title={t.common.empty} />
      ) : (
        <Card>
          <ul>
            {items.map((opportunity) => (
              <li key={opportunity.id}>
                <Row
                  className="flex-wrap wrap-anywhere"
                  label={
                    <Heading level={2} variant="heading-xs">
                      {opportunity.party_name}
                    </Heading>
                  }
                  actions={
                    canEdit && opportunity.is_open ? (
                      <Button
                        type="button"
                        size="compact"
                        variant="secondary"
                        icon="check"
                        disabled={pending !== null}
                        disabledReason={t.sales.saving}
                        onClick={() => openWin(opportunity)}
                      >
                        {t.sales.markWon}
                      </Button>
                    ) : undefined
                  }
                >
                  <dl className="flex flex-wrap gap-x-(--w-space-6) gap-y-(--w-space-2)">
                    <div>
                      <dt>
                        <Text as="span" variant="caption" tone="secondary">
                          {t.sales.interest}
                        </Text>
                      </dt>
                      <dd>
                        <Text as="span" variant="body-sm">
                          {opportunity.interest_name}
                        </Text>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <Text as="span" variant="caption" tone="secondary">
                          {t.sales.stage}
                        </Text>
                      </dt>
                      <dd>
                        <StatusBadge
                          tone={
                            opportunity.stage === 'won'
                              ? 'success'
                              : opportunity.stage === 'lost'
                                ? 'danger'
                                : 'info'
                          }
                        >
                          {t.sales.stages[opportunity.stage]}
                        </StatusBadge>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <Text as="span" variant="caption" tone="secondary">
                          {t.sales.followUp}
                        </Text>
                      </dt>
                      <dd>
                        <Text as="span" variant="body-sm">
                          <time dateTime={opportunity.follow_up_date}>
                            {dates.format(new Date(opportunity.follow_up_date))}
                          </time>
                        </Text>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <Text as="span" variant="caption" tone="secondary">
                          {t.sales.nextAction}
                        </Text>
                      </dt>
                      <dd>
                        <Text as="span" variant="body-sm">
                          {opportunity.next_action}
                        </Text>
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
