import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { Expense, FinanceOverview, MoneyTotals } from '@/types/api';
import { ExpensesPage, FinanceOverviewPage } from '@/pages/FinancePages';

const role = { current: 'owner' };
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: role.current } } }),
}));

const totals = (
  by: Record<string, string>,
  cop: string,
  unconverted: string[] = [],
): MoneyTotals => ({
  cop,
  by_currency: by,
  unconverted,
});

const overview: FinanceOverview = {
  month: '2026-12-01',
  income: {
    invoices: totals({ COP: '2000000.00', EUR: '10.00' }, '2000000.00', ['EUR']),
    subscriptions: totals({}, '0.00'),
    cop: '2000000.00',
  },
  costs: {
    expenses: totals({ COP: '500000.00' }, '500000.00'),
    operating: totals({ USD: '12.50' }, '50000.00'),
    cop: '550000.00',
  },
  net_cop: '1450000.00',
  receivable: totals({ COP: '300000.00' }, '300000.00'),
  overdue: totals({}, '0.00'),
  expenses_waiting_approval: 1,
  usd_rate: '4000.0000',
};

const requested: Expense = {
  id: 9,
  date: '2026-12-04',
  description: 'Client visit',
  category: 'other',
  provider: '',
  amount: '120000.00',
  currency: 'COP',
  product: null,
  product_name: null,
  project: null,
  project_name: null,
  status: 'requested',
  requested_by_name: 'Alex Rivera',
  approved_by_name: null,
  approved_at: null,
  paid_on: null,
  notes: '',
};

type Call = { url: string; method: string };

function stubApi() {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      calls.push({ url, method });
      const payload =
        url === '/api/v1/auth/csrf/'
          ? { csrfToken: 'token' }
          : url === '/api/v1/finance/overview/'
            ? overview
            : url.startsWith('/api/v1/finance/cash-flow/')
              ? [
                  {
                    month: '2026-12-01',
                    in_cop: '2000000.00',
                    out_cop: '550000.00',
                    net_cop: '1450000.00',
                  },
                ]
              : url === '/api/v1/finance/expenses/' && method === 'GET'
                ? [requested]
                : method === 'POST'
                  ? { ...requested, status: 'approved' }
                  : [];
      return {
        ok: true,
        status: 200,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
      };
    }),
  );
  return calls;
}

function renderWith(node: React.ReactNode) {
  render(
    <ThemeProvider>
      <LanguageProvider>{node}</LanguageProvider>
    </ThemeProvider>,
  );
}

describe('Finance', () => {
  beforeEach(() => {
    window.localStorage.clear();
    role.current = 'owner';
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('shows the month in COP and names the currencies without a rate', async () => {
    stubApi();
    renderWith(<FinanceOverviewPage />);
    expect(await screen.findByText('1,450,000 COP')).toBeInTheDocument();
    expect(screen.getByText('2,000,000 COP + 10 EUR')).toBeInTheDocument();
    expect(screen.getByText('Without a rate, left out of the COP total: EUR.')).toBeInTheDocument();
  });

  it('lets the owner approve a requested expense', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderWith(<ExpensesPage />);
    expect(await screen.findByText('Requested by Alex Rivera')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(calls.some((call) => call.url === '/api/v1/finance/expenses/9/approve/')).toBe(true),
    );
  });

  it('lets a salesperson request but not approve', async () => {
    role.current = 'commercial';
    stubApi();
    renderWith(<ExpensesPage />);
    expect(await screen.findByText('Client visit')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request expense' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });
});
