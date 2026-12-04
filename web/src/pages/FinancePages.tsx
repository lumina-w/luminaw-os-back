import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Heading,
  Notice,
  Row,
  StatusBadge,
  Text,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { RecordCards } from '../components/platform/RecordCards';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { apiMessage } from '../lib/work';
import type {
  CashFlowMonth,
  Client,
  ClientProject,
  ExchangeRate,
  Expense,
  FinanceOverview,
  FinanceReport,
  Invoice,
  MoneyTotals,
  Product,
  Profitability,
  SubscriptionRevenue,
} from '../types/api';
import { useFetch } from './HubPages';

const list = <T,>(data: T[] | null) => (Array.isArray(data) ? data : []);

function useMoney() {
  const { locale, t } = useLanguage();
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const cop = (value: string | null | undefined) =>
    value === null || value === undefined
      ? t.finance.noData
      : `${number.format(Number(value))} COP`;
  const totals = (value: MoneyTotals) => {
    const parts = Object.entries(value.by_currency).map(
      ([currency, amount]) => `${number.format(Number(amount))} ${currency}`,
    );
    return parts.length ? parts.join(' + ') : '0';
  };
  return { cop, totals, number };
}

function Unconverted({ value }: { value: MoneyTotals }) {
  const { t } = useLanguage();
  if (value.unconverted.length === 0) return null;
  return (
    <Text variant="caption" tone="secondary">
      {t.finance.unconverted.replace('{currencies}', value.unconverted.join(', '))}
    </Text>
  );
}

/** The month in COP: income, costs, net, receivables and what waits for approval. */
export function FinanceOverviewPage() {
  const { t } = useLanguage();
  const f = t.finance;
  const { cop, totals } = useMoney();
  const { data, loading, failed } = useFetch<FinanceOverview>('/api/v1/finance/overview/');
  const flow = useFetch<CashFlowMonth[]>('/api/v1/finance/cash-flow/?months=6');

  if (loading) return <LoadingPage />;
  if (failed || !data || !data.income) return <Notice tone="danger">{t.work.loadError}</Notice>;

  return (
    <div className="grid gap-(--w-space-4) lg:grid-cols-2">
      <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
        <Heading level={2} variant="heading-xs">
          {f.income}
        </Heading>
        <Row label={f.invoices}>
          <Text variant="body-sm">{totals(data.income.invoices)}</Text>
        </Row>
        <Row label={f.subscriptions}>
          <Text variant="body-sm">{totals(data.income.subscriptions)}</Text>
        </Row>
        <Row label={f.totalCop}>
          <Text variant="label-md">{cop(data.income.cop)}</Text>
        </Row>
        <Unconverted value={data.income.invoices} />
      </Card>
      <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
        <Heading level={2} variant="heading-xs">
          {f.costs}
        </Heading>
        <Row label={f.expenses}>
          <Text variant="body-sm">{totals(data.costs.expenses)}</Text>
        </Row>
        <Row label={f.operating}>
          <Text variant="body-sm">{totals(data.costs.operating)}</Text>
        </Row>
        <Row label={f.totalCop}>
          <Text variant="label-md">{cop(data.costs.cop)}</Text>
        </Row>
        <Unconverted value={data.costs.operating} />
      </Card>
      <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
        <Heading level={2} variant="heading-xs">
          {f.result}
        </Heading>
        <Row label={f.net}>
          <Text variant="label-md">{cop(data.net_cop)}</Text>
        </Row>
        <Row label={f.receivable}>
          <Text variant="body-sm">{cop(data.receivable.cop)}</Text>
        </Row>
        <Row label={f.overdue}>
          <Text variant="body-sm">{cop(data.overdue.cop)}</Text>
        </Row>
        <Row label={f.waitingApproval}>
          <Text variant="body-sm">{String(data.expenses_waiting_approval)}</Text>
        </Row>
        <Row label={f.usdRate}>
          <Text variant="body-sm">{data.usd_rate ? cop(data.usd_rate) : f.noRate}</Text>
        </Row>
      </Card>
      <Card as="section" className="grid gap-(--w-space-2) wrap-anywhere">
        <Heading level={2} variant="heading-xs">
          {f.cashFlow}
        </Heading>
        {list(flow.data).map((month) => (
          <Row key={month.month} label={month.month.slice(0, 7)}>
            <Text variant="caption">
              {f.flowRow
                .replace('{in}', cop(month.in_cop))
                .replace('{out}', cop(month.out_cop))
                .replace('{net}', cop(month.net_cop))}
            </Text>
          </Row>
        ))}
      </Card>
    </div>
  );
}

/** Subscription revenue from the commercial integration: MRR, ARR, churn and collections per product. */
export function SubscriptionRevenuePage() {
  const { t } = useLanguage();
  const f = t.finance;
  const { cop, totals } = useMoney();
  const { data, loading, failed } = useFetch<SubscriptionRevenue>('/api/v1/finance/subscriptions/');
  if (loading) return <LoadingPage />;
  if (failed || !data || !data.products) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (data.products.length === 0) return <EmptyState title={f.noSources} />;
  return (
    <div className="grid gap-(--w-space-4) lg:grid-cols-2">
      {data.products.map((row) => (
        <Card key={row.product} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
          <Heading level={2} variant="heading-xs">
            {row.product}
          </Heading>
          <Row label={f.mrr}>
            <Text variant="body-sm">{`${totals(row.mrr)} (${cop(row.mrr.cop)})`}</Text>
          </Row>
          <Row label={f.arr}>
            <Text variant="body-sm">{cop(row.arr_cop)}</Text>
          </Row>
          <Row label={f.activeSubscriptions}>
            <Text variant="body-sm">{String(row.active_subscriptions)}</Text>
          </Row>
          <Row label={f.churn}>
            <Text variant="body-sm">
              {row.churn_rate === null
                ? f.noData
                : `${(row.churn_rate * 100).toFixed(1)}% (${row.churned})`}
            </Text>
          </Row>
          <Row label={f.collected}>
            <Text variant="body-sm">{totals(row.collected)}</Text>
          </Row>
          {row.unpriced_subscriptions > 0 && (
            <Text variant="caption" tone="secondary">
              {f.unpriced.replace('{count}', String(row.unpriced_subscriptions))}
            </Text>
          )}
        </Card>
      ))}
    </div>
  );
}

/** Profitability per product (this month) and per client project (its whole life). */
export function ProfitabilityPage() {
  const { t } = useLanguage();
  const f = t.finance;
  const { cop, totals } = useMoney();
  const { data, loading, failed } = useFetch<Profitability>('/api/v1/finance/profitability/');
  if (loading) return <LoadingPage />;
  if (failed || !data || !data.products) return <Notice tone="danger">{t.work.loadError}</Notice>;
  return (
    <div className="grid gap-(--w-space-6)">
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {f.perProduct}
        </Heading>
        {data.products.length === 0 ? (
          <Text tone="secondary">{f.noData}</Text>
        ) : (
          <div className="grid gap-(--w-space-4) lg:grid-cols-2">
            {data.products.map((row) => (
              <Card key={row.product_id} className="grid gap-(--w-space-2) wrap-anywhere">
                <Heading level={3} variant="heading-xs">
                  {row.product}
                </Heading>
                <Row label={f.revenue}>
                  <Text variant="body-sm">{totals(row.revenue)}</Text>
                </Row>
                <Row label={f.cost}>
                  <Text variant="body-sm">{totals(row.cost)}</Text>
                </Row>
                <Row label={f.margin}>
                  <Text variant="label-md">{cop(row.margin_cop)}</Text>
                </Row>
              </Card>
            ))}
          </div>
        )}
      </section>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {f.perProject}
        </Heading>
        {data.projects.length === 0 ? (
          <Text tone="secondary">{f.noData}</Text>
        ) : (
          <div className="grid gap-(--w-space-4) lg:grid-cols-2">
            {data.projects.map((row) => (
              <Card key={row.project_id} className="grid gap-(--w-space-2) wrap-anywhere">
                <Heading level={3} variant="heading-xs">
                  {row.project}
                </Heading>
                <Text variant="caption" tone="secondary">
                  {row.client}
                </Text>
                <Row label={f.budget}>
                  <Text variant="body-sm">{totals(row.budget)}</Text>
                </Row>
                <Row label={f.invoiced}>
                  <Text variant="body-sm">{totals(row.invoiced)}</Text>
                </Row>
                <Row label={f.collected}>
                  <Text variant="body-sm">{totals(row.collected)}</Text>
                </Row>
                <Row label={f.cost}>
                  <Text variant="body-sm">{totals(row.cost)}</Text>
                </Row>
                <Row label={f.hours}>
                  <Text variant="body-sm">
                    {f.hoursRow
                      .replace('{actual}', row.hours.actual)
                      .replace('{estimated}', row.hours.estimated)}
                  </Text>
                </Row>
                <Row label={f.margin}>
                  <Text variant="label-md">{cop(row.margin_cop)}</Text>
                </Row>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

const INVOICE_TONES: Record<Invoice['status'], StatusTone> = {
  draft: 'neutral',
  issued: 'info',
  paid: 'success',
  void: 'neutral',
};

function Moves({
  moves,
  onDone,
}: {
  moves: { key: string; label: string; url: string; primary?: boolean }[];
  onDone: () => void;
}) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function run(key: string, url: string) {
    setBusy(key);
    setError(null);
    try {
      await apiRequest(url, { method: 'POST', body: '{}' });
      onDone();
    } catch (err) {
      setError(apiMessage(err, t.work.actionError));
    } finally {
      setBusy(null);
    }
  }
  if (moves.length === 0) return null;
  return (
    <div className="grid gap-(--w-space-2)">
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex flex-wrap gap-(--w-space-2)">
        {moves.map((move) => (
          <Button
            key={move.key}
            type="button"
            size="compact"
            variant={move.primary ? 'primary' : 'secondary'}
            icon="check"
            loading={busy === move.key}
            loadingLabel={t.work.saving}
            onClick={() => void run(move.key, move.url)}
          >
            {move.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** Invoices of projects and services, from draft to paid. */
export function InvoicesPage() {
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const f = t.finance;
  const owner = auth.user?.role === 'owner';
  const { number } = useMoney();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const clients = useFetch<Client[]>(owner ? '/api/v1/clients/' : null);
  const projects = useFetch<ClientProject[]>(owner ? '/api/v1/projects/' : null);
  const products = useFetch<Product[]>(owner ? '/api/v1/products/' : null);
  const day = (value: string) => dates.format(new Date(`${value}T12:00:00`));

  return (
    <RecordCards<Invoice>
      url="/api/v1/finance/invoices/"
      createUrl="/api/v1/finance/invoices/"
      createLabel={f.newInvoice}
      canCreate={owner}
      fields={[
        { name: 'number', label: f.number, required: true, max: 40 },
        {
          name: 'client',
          label: f.client,
          kind: 'select',
          required: true,
          numeric: true,
          options: list(clients.data).map((item) => ({ value: String(item.id), label: item.name })),
        },
        {
          name: 'project',
          label: f.project,
          kind: 'select',
          numeric: true,
          options: list(projects.data).map((item) => ({
            value: String(item.id),
            label: item.name,
          })),
        },
        {
          name: 'product',
          label: f.product,
          kind: 'select',
          numeric: true,
          options: list(products.data).map((item) => ({
            value: String(item.id),
            label: item.name,
          })),
        },
        { name: 'concept', label: f.concept, required: true, max: 200 },
        { name: 'issue_date', label: f.issueDate, kind: 'date', required: true },
        { name: 'due_date', label: f.dueDate, kind: 'date', required: true },
        { name: 'amount', label: f.amount, kind: 'number', required: true },
        { name: 'currency', label: f.currency, required: true, max: 3 },
        { name: 'notes', label: f.notes, kind: 'textarea' },
      ]}
      initial={{ currency: 'COP' }}
      emptyText={f.noInvoices}
      render={(invoice, reload) => ({
        title: `${invoice.number} · ${invoice.client_name}`,
        badge: (
          <StatusBadge tone={invoice.overdue ? 'danger' : INVOICE_TONES[invoice.status]}>
            {invoice.overdue ? f.overdueBadge : f.invoiceStatus[invoice.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <Text variant="body-sm">{invoice.concept}</Text>
            <Text variant="caption" tone="secondary">
              {[
                `${number.format(Number(invoice.amount))} ${invoice.currency}`,
                f.issuedDue
                  .replace('{issued}', day(invoice.issue_date))
                  .replace('{due}', day(invoice.due_date)),
                invoice.paid_on ? f.paidOn.replace('{date}', day(invoice.paid_on)) : '',
                invoice.project_name ?? '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {owner && (
              <Moves
                onDone={reload}
                moves={[
                  ...(invoice.status === 'draft'
                    ? [
                        {
                          key: 'issue',
                          label: f.issue,
                          url: `/api/v1/finance/invoices/${invoice.id}/issue/`,
                          primary: true,
                        },
                      ]
                    : []),
                  ...(invoice.status === 'issued'
                    ? [
                        {
                          key: 'paid',
                          label: f.markPaid,
                          url: `/api/v1/finance/invoices/${invoice.id}/paid/`,
                          primary: true,
                        },
                      ]
                    : []),
                  ...(invoice.status === 'draft' || invoice.status === 'issued'
                    ? [
                        {
                          key: 'void',
                          label: f.void,
                          url: `/api/v1/finance/invoices/${invoice.id}/void/`,
                        },
                      ]
                    : []),
                ]}
              />
            )}
          </>
        ),
      })}
    />
  );
}

const EXPENSE_TONES: Record<Expense['status'], StatusTone> = {
  requested: 'warning',
  approved: 'info',
  paid: 'success',
  rejected: 'neutral',
};

/** Expenses: anyone requests one, the owner approves it, and only then it is paid. */
export function ExpensesPage() {
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const f = t.finance;
  const owner = auth.user?.role === 'owner';
  const canRequest = auth.user?.role !== 'read_only';
  const { number } = useMoney();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const products = useFetch<Product[]>('/api/v1/products/');
  const projects = useFetch<ClientProject[]>('/api/v1/projects/');

  return (
    <RecordCards<Expense>
      url="/api/v1/finance/expenses/"
      createUrl="/api/v1/finance/expenses/"
      createLabel={f.requestExpense}
      canCreate={canRequest}
      fields={[
        { name: 'date', label: f.date, kind: 'date', required: true },
        { name: 'description', label: f.description, required: true, max: 200 },
        {
          name: 'category',
          label: f.category,
          kind: 'select',
          required: true,
          options: (Object.keys(f.categories) as (keyof typeof f.categories)[]).map((value) => ({
            value,
            label: f.categories[value],
          })),
        },
        { name: 'provider', label: f.provider, max: 120 },
        { name: 'amount', label: f.amount, kind: 'number', required: true },
        { name: 'currency', label: f.currency, required: true, max: 3 },
        {
          name: 'product',
          label: f.product,
          kind: 'select',
          numeric: true,
          options: list(products.data).map((item) => ({
            value: String(item.id),
            label: item.name,
          })),
        },
        {
          name: 'project',
          label: f.project,
          kind: 'select',
          numeric: true,
          options: list(projects.data).map((item) => ({
            value: String(item.id),
            label: item.name,
          })),
        },
        { name: 'notes', label: f.notes, kind: 'textarea' },
      ]}
      initial={{ currency: 'COP', category: 'other' }}
      emptyText={f.noExpenses}
      render={(expense, reload) => ({
        title: expense.description,
        badge: (
          <StatusBadge tone={EXPENSE_TONES[expense.status]}>
            {f.expenseStatus[expense.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {[
                `${number.format(Number(expense.amount))} ${expense.currency}`,
                f.categories[expense.category],
                expense.provider,
                dates.format(new Date(`${expense.date}T12:00:00`)),
                expense.project_name ?? expense.product_name ?? '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <div className="flex flex-wrap gap-(--w-space-2)">
              {expense.requested_by_name && (
                <Badge>{f.requestedBy.replace('{name}', expense.requested_by_name)}</Badge>
              )}
              {expense.approved_by_name && expense.status !== 'rejected' && (
                <Badge>{f.approvedBy.replace('{name}', expense.approved_by_name)}</Badge>
              )}
            </div>
            {owner && (
              <Moves
                onDone={reload}
                moves={[
                  ...(expense.status === 'requested'
                    ? [
                        {
                          key: 'approve',
                          label: f.approve,
                          url: `/api/v1/finance/expenses/${expense.id}/approve/`,
                          primary: true,
                        },
                        {
                          key: 'reject',
                          label: f.reject,
                          url: `/api/v1/finance/expenses/${expense.id}/reject/`,
                        },
                      ]
                    : []),
                  ...(expense.status === 'approved'
                    ? [
                        {
                          key: 'pay',
                          label: f.markPaid,
                          url: `/api/v1/finance/expenses/${expense.id}/pay/`,
                          primary: true,
                        },
                      ]
                    : []),
                ]}
              />
            )}
          </>
        ),
      })}
    />
  );
}

/** Exchange rates: the daily TRM for USD and any rate entered by hand. */
export function ExchangeRatesPage() {
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const f = t.finance;
  const owner = auth.user?.role === 'owner';
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  async function fetchTrm() {
    setMessage(null);
    try {
      const result = await apiRequest<{ days: number }>('/api/v1/finance/rates/fetch/', {
        method: 'POST',
        body: '{}',
      });
      setMessage({ tone: 'success', text: f.trmFetched.replace('{days}', String(result.days)) });
      setRevision((previous) => previous + 1);
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.actionError) });
    }
  }

  return (
    <div className="grid gap-(--w-space-4)">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <RecordCards<ExchangeRate>
        url="/api/v1/finance/rates/"
        createUrl="/api/v1/finance/rates/"
        createLabel={f.addRate}
        canCreate={owner}
        revision={revision}
        toolbar={
          owner ? (
            <Button
              type="button"
              variant="ghost"
              icon="arrow-bend-down-right"
              onClick={() => void fetchTrm()}
            >
              {f.fetchTrm}
            </Button>
          ) : undefined
        }
        fields={[
          { name: 'date', label: f.date, kind: 'date', required: true },
          { name: 'currency', label: f.currency, required: true, max: 3 },
          { name: 'cop_per_unit', label: f.copPerUnit, kind: 'number', required: true },
        ]}
        emptyText={f.noRates}
        render={(row) => ({
          title: `${row.currency} · ${dates.format(new Date(`${row.date}T12:00:00`))}`,
          badge: <Badge>{row.source === 'trm' ? f.trm : f.manual}</Badge>,
          body: <Text variant="body-sm">{`${row.cop_per_unit} COP`}</Text>,
        })}
      />
    </div>
  );
}

/** The monthly finance reports, written from the facts by the finance agent when there is one. */
export function FinanceReportsPage() {
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const f = t.finance;
  const owner = auth.user?.role === 'owner';
  const months = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
  const { data, loading, failed, reload } = useFetch<FinanceReport[]>('/api/v1/finance/reports/');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function compose() {
    setBusy(true);
    setError(null);
    try {
      await apiRequest('/api/v1/finance/reports/compose/', { method: 'POST', body: '{}' });
      reload();
    } catch (err) {
      setError(apiMessage(err, t.work.actionError));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingPage />;
  if (failed) return <Notice tone="danger">{t.work.loadError}</Notice>;
  const reports = list(data);

  return (
    <div className="grid gap-(--w-space-4)">
      {error && <Notice tone="danger">{error}</Notice>}
      {owner && (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="secondary"
            icon="file-text"
            loading={busy}
            loadingLabel={t.work.saving}
            onClick={() => void compose()}
          >
            {f.writeReport}
          </Button>
        </div>
      )}
      {reports.length === 0 ? (
        <EmptyState title={f.noReports} />
      ) : (
        reports.map((report) => (
          <Card key={report.id} as="section" className="grid gap-(--w-space-3) wrap-anywhere">
            <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
              <Heading level={2} variant="heading-xs">
                {months.format(new Date(`${report.month}T12:00:00`))}
              </Heading>
              <Badge>{report.written_by_agent ? f.byAgent : f.fromFacts}</Badge>
            </div>
            {report.anomalies.length > 0 && (
              <Notice tone="warning">
                <ul className="grid gap-(--w-space-1)">
                  {report.anomalies.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </Notice>
            )}
            <Text variant="body-sm" className="whitespace-pre-wrap">
              {report.body}
            </Text>
          </Card>
        ))
      )}
    </div>
  );
}
