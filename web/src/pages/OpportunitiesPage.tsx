import { localizeSeededText } from '../i18n/translations';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useEffect, useState, type FormEvent } from 'react';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Heading,
  Input,
  Notice,
  Row,
  Select,
  StatusBadge,
  Text,
} from '@lumina-w/w-ui';
import { DeleteRecordDialog } from '../components/records/DeleteRecordDialog';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ApiError, apiRequest } from '../lib/api';
import { isPendingApproval, writeAccess } from '../lib/approvals';
import { useWorkOptions } from '../lib/work';
import type { Opportunity, Product, Service } from '../types/api';

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function OpportunitiesPage() {
  const { auth } = useAuth();
  const { locale, t } = useLanguage();
  const { canEdit } = writeAccess(auth.user, 'commercial');
  const isOwner = auth.user?.role === 'owner';
  const [sentForApproval, setSentForApproval] = useState(false);

  const [items, setItems] = useState<Opportunity[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);

  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Opportunity | null>(null);
  const [deleting, setDeleting] = useState<Opportunity | null>(null);
  const [partyName, setPartyName] = useState('');
  const [interestKey, setInterestKey] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [closeDate, setCloseDate] = useState('');
  const [dealKind, setDealKind] = useState<Opportunity['kind']>('new');
  const { catalog } = useWorkOptions();
  const isOwnerRole = auth.user?.role === 'owner';
  const [followUpDate, setFollowUpDate] = useState(today);
  const [createError, setCreateError] = useState<
    'noInterests' | 'invalidOpportunity' | 'createError' | 'saveError' | null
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
    ...products.map(({ id, name }) => ({
      value: `product:${id}`,
      label: localizeSeededText(name, locale),
    })),
    ...services.map(({ id, name }) => ({
      value: `service:${id}`,
      label: localizeSeededText(name, locale),
    })),
  ];
  const interest = interests.some(({ value }) => value === interestKey)
    ? interestKey
    : (interests[0]?.value ?? '');

  function reload() {
    setLoading(true);
    setLoadFailed(false);
    setRevision((previous) => previous + 1);
  }

  const canSubmitCreate = Boolean(
    partyName.trim() && interest && followUpDate && nextAction.trim(),
  );

  function openForm(opportunity: Opportunity | null) {
    setEditing(opportunity);
    setPartyName(opportunity?.party_name ?? '');
    setInterestKey(
      opportunity?.product
        ? `product:${opportunity.product}`
        : opportunity?.service
          ? `service:${opportunity.service}`
          : '',
    );
    setNextAction(opportunity?.next_action ?? '');
    setFollowUpDate(opportunity?.follow_up_date ?? today());
    setAmount(opportunity?.amount ?? '');
    setCurrency(opportunity?.currency ?? '');
    setOwnerId(
      opportunity?.owner ? String(opportunity.owner) : auth.user ? String(auth.user.id) : '',
    );
    setCloseDate(opportunity?.expected_close_date ?? '');
    setDealKind(opportunity?.kind ?? 'new');
    setCreateError(null);
    setShowCreate(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending || !canSubmitCreate) return;
    if (!interest) {
      setCreateError('noInterests');
      return;
    }

    const [kind, id] = interest.split(':');
    setCreateError(null);
    setPending('create');
    try {
      const fields = {
        party_name: partyName,
        product: kind === 'product' ? Number(id) : null,
        service: kind === 'service' ? Number(id) : null,
        next_action: nextAction,
        follow_up_date: followUpDate,
        amount: amount || null,
        currency: currency.trim().toUpperCase(),
        owner: ownerId ? Number(ownerId) : null,
        expected_close_date: closeDate || null,
        kind: dealKind,
      };
      const saved = await apiRequest<unknown>(
        editing ? `/api/v1/opportunities/${editing.id}/` : '/api/v1/opportunities/',
        {
          method: editing ? 'PATCH' : 'POST',
          body: JSON.stringify(editing ? fields : { ...fields, stage: 'new' }),
        },
      );
      setSentForApproval(isPendingApproval(saved));
      setShowCreate(false);
      setEditing(null);
      reload();
    } catch (error) {
      setCreateError(
        error instanceof ApiError && error.status === 400
          ? 'invalidOpportunity'
          : editing
            ? 'saveError'
            : 'createError',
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
    if (
      !winning ||
      pending ||
      !contactName.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    )
      return;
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

  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

  return (
    <div className="grid gap-(--w-space-6)">
      {sentForApproval && <Notice tone="success">{t.approvals.sentForApproval}</Notice>}
      <div className="flex flex-wrap items-center justify-end gap-(--w-space-4)">
        {canEdit && (
          <Button
            type="button"
            variant="secondary"
            icon="plus"
            disabled={pending === 'create'}
            disabledReason={t.sales.saving}
            aria-expanded={showCreate}
            onClick={() => openForm(null)}
          >
            {t.sales.add}
          </Button>
        )}
      </div>

      {canEdit && (
        <Dialog
          className="m-auto"
          open={showCreate}
          title={
            <Text as="span" variant="heading-sm">
              {editing ? t.sales.editTitle : t.sales.add}
            </Text>
          }
          onClose={() => setShowCreate(false)}
        >
          <form className="w-form-layout mt-(--w-space-4)" onSubmit={handleSubmit}>
            {!editing && <Text tone="secondary">{t.sales.addDescription}</Text>}
            <div className="w-form-layout__fields">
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
                <Field label={t.sales.amount}>
                  {(control) => (
                    <Input
                      {...control}
                      name="amount"
                      type="number"
                      min={0}
                      step="0.01"
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                    />
                  )}
                </Field>
                <Field label={t.sales.currency} required={Boolean(amount)}>
                  {(control) => (
                    <Input
                      {...control}
                      name="currency"
                      maxLength={3}
                      value={currency}
                      onChange={(event) => setCurrency(event.target.value)}
                    />
                  )}
                </Field>
                <Field label={t.cycle.kindLabel}>
                  {(control) => (
                    <Select
                      {...control}
                      name="kind"
                      options={(['new', 'renewal', 'upsell'] as const).map((value) => ({
                        value,
                        label: t.cycle.kinds[value],
                      }))}
                      emptyText={t.common.noOptions}
                      value={dealKind}
                      onValueChange={(next) => setDealKind(next as Opportunity['kind'])}
                    />
                  )}
                </Field>
                <Field label={t.sales.expectedClose}>
                  {(control) => (
                    <Input
                      {...control}
                      name="expected_close_date"
                      type="date"
                      value={closeDate}
                      onChange={(event) => setCloseDate(event.target.value)}
                    />
                  )}
                </Field>
                {isOwnerRole && (
                  <Field label={t.sales.owner}>
                    {(control) => (
                      <Select
                        {...control}
                        name="owner"
                        options={[
                          { value: '', label: t.work.unassigned },
                          ...(catalog?.assignees ?? [])
                            .filter((item) => item.kind === 'human')
                            .map((item) => ({ value: String(item.id), label: item.name })),
                        ]}
                        emptyText={t.common.noOptions}
                        value={ownerId}
                        onValueChange={setOwnerId}
                      />
                    )}
                  </Field>
                )}
              </div>
            </div>
            <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
              <Button
                type="button"
                variant="secondary"
                icon="x"
                onClick={() => setShowCreate(false)}
              >
                {t.common.cancel}
              </Button>
              <Button
                type="submit"
                icon="check"
                disabled={!canSubmitCreate}
                disabledReason={t.common.completeFields}
                loading={pending === 'create'}
                loadingLabel={t.sales.saving}
              >
                {t.common.save}
              </Button>
            </div>
          </form>
        </Dialog>
      )}

      {canEdit && (
        <Dialog
          open={Boolean(winning)}
          title={`${t.sales.winTitle}: ${winning?.party_name ?? ''}`}
          onClose={closeWin}
          className="m-auto wrap-anywhere"
        >
          {winning && (
            <form className="w-form-layout mt-(--w-space-4)" onSubmit={handleWin}>
              <div className="w-form-layout__fields">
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
                      maxLength={254}
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  )}
                </Field>
              </div>
              <div className="flex flex-nowrap justify-center gap-(--w-space-3)">
                <Button
                  type="button"
                  icon="x"
                  variant="secondary"
                  onClick={closeWin}
                  disabled={pending === 'win'}
                  disabledReason={t.sales.saving}
                >
                  {t.common.cancel}
                </Button>
                <Button
                  type="submit"
                  icon="check"
                  disabled={!contactName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())}
                  disabledReason={t.common.completeFields}
                  loading={pending === 'win'}
                  loadingLabel={t.sales.saving}
                >
                  {t.sales.markWon}
                </Button>
              </div>
            </form>
          )}
        </Dialog>
      )}

      {loading ? (
        <LoadingPage />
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
                    canEdit ? (
                      <div className="flex flex-wrap items-center gap-(--w-space-2)">
                        {isOwner && opportunity.is_open && (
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
                        )}
                        <div
                          className="flex gap-(--w-space-2)"
                          role="group"
                          aria-label={t.common.actions}
                        >
                          {opportunity.is_open && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="compact"
                              icon="pencil-simple"
                              aria-label={`${t.common.edit} ${opportunity.party_name}`}
                              onClick={() => openForm(opportunity)}
                            >
                              {t.common.edit}
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="compact"
                            icon="trash"
                            tone="danger"
                            aria-label={`${t.common.delete} ${opportunity.party_name}`}
                            onClick={() => setDeleting(opportunity)}
                          >
                            {t.common.delete}
                          </Button>
                        </div>
                      </div>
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
                          {localizeSeededText(opportunity.interest_name, locale)}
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
                            {dates.format(new Date(`${opportunity.follow_up_date}T00:00:00`))}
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
                    {opportunity.amount && (
                      <div>
                        <dt>
                          <Text as="span" variant="caption" tone="secondary">
                            {t.sales.amount}
                          </Text>
                        </dt>
                        <dd>
                          <Text as="span" variant="body-sm">
                            {`${opportunity.amount} ${opportunity.currency}`}
                          </Text>
                        </dd>
                      </div>
                    )}
                    {opportunity.owner_name && (
                      <div>
                        <dt>
                          <Text as="span" variant="caption" tone="secondary">
                            {t.sales.owner}
                          </Text>
                        </dt>
                        <dd>
                          <Text as="span" variant="body-sm">
                            {opportunity.owner_name}
                          </Text>
                        </dd>
                      </div>
                    )}
                    {opportunity.expected_close_date && (
                      <div>
                        <dt>
                          <Text as="span" variant="caption" tone="secondary">
                            {t.sales.expectedClose}
                          </Text>
                        </dt>
                        <dd>
                          <Text as="span" variant="body-sm">
                            <time dateTime={opportunity.expected_close_date}>
                              {dates.format(
                                new Date(`${opportunity.expected_close_date}T00:00:00`),
                              )}
                            </time>
                          </Text>
                        </dd>
                      </div>
                    )}
                  </dl>
                </Row>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <DeleteRecordDialog
        path={deleting ? `/api/v1/opportunities/${deleting.id}/` : null}
        name={deleting?.party_name ?? ''}
        onClose={() => setDeleting(null)}
        onDeleted={(requested) => {
          setSentForApproval(requested);
          reload();
        }}
      />
    </div>
  );
}
