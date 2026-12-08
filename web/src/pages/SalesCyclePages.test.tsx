import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { CommercialSummary, Contract, Proposal } from '@/types/api';
import { ContractsPage, ProposalsPage, SalesOverviewPage } from '@/pages/SalesCyclePages';

const role = { current: 'owner' };
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: role.current } } }),
}));

const pending: Proposal = {
  id: 7,
  opportunity: 3,
  opportunity_name: 'Agro Sur',
  client_name: 'Finca Norte',
  template: null,
  title: 'TerraCore rollout',
  status: 'pending',
  valid_until: null,
  drafted_by_agent: true,
  approved_by_name: null,
  approved_at: null,
  sent_at: null,
  decided_at: null,
  created_at: '2026-12-04T10:00:00Z',
  updated_at: '2026-12-04T10:00:00Z',
  current: {
    id: 11,
    number: 2,
    body: 'Alcance y entregables',
    amount: '12000000.00',
    currency: 'COP',
    notes: '',
    created_by_name: 'Ana',
    created_at: '2026-12-04T10:00:00Z',
  },
  versions: [],
};

const contract: Contract = {
  id: 5,
  client: 1,
  client_name: 'Finca Norte',
  opportunity: null,
  proposal: null,
  product: 2,
  product_name: 'TerraCore',
  service: null,
  service_name: null,
  title: 'TerraCore annual',
  status: 'active',
  start_date: '2026-01-01',
  end_date: null,
  renewal_date: '2026-12-20',
  auto_renew: false,
  notice_days: 30,
  value: '1500000.00',
  currency: 'COP',
  billing: 'monthly',
  notes: '',
  renewal_due: true,
};

const summary: CommercialSummary = {
  pipeline: { open: 2, by_stage: {}, value: { COP: '12000000.00', USD: '7.00' }, by_kind: {} },
  conversion_90d: { won: 1, lost: 1, rate: 0.5 },
  won_90d_by_kind: {},
  proposals: { pending: 1 },
  contracts: { active: 1, value: { COP: '1500000.00' }, renewals_60d: [] },
  demos_upcoming: 0,
};

type Call = { url: string; method: string; body?: string };

function stubApi() {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      calls.push({ url, method, body: init.body as string | undefined });
      const payload =
        url === '/api/v1/auth/csrf/'
          ? { csrfToken: 'token' }
          : url === '/api/v1/commercial/summary/'
            ? summary
            : url === '/api/v1/commercial/proposals/' && method === 'GET'
              ? [pending]
              : url === '/api/v1/commercial/contracts/' && method === 'GET'
                ? [contract]
                : url.endsWith('/renew/')
                  ? { opportunity: 9, created: true }
                  : method === 'POST'
                    ? pending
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

describe('Commercial cycle', () => {
  beforeEach(() => {
    window.localStorage.clear();
    role.current = 'owner';
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('keeps currencies apart in the overview', async () => {
    stubApi();
    renderWith(<SalesOverviewPage />);
    expect(await screen.findByText('12,000,000 COP + 7 USD')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

  it('lets the owner approve a pending proposal', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderWith(<ProposalsPage />);
    expect(await screen.findByText('Drafted by the commercial agent')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(
        calls.some(
          (call) =>
            call.url === '/api/v1/commercial/proposals/7/approve/' && call.method === 'POST',
        ),
      ).toBe(true),
    );
  });

  it('hides approval from a salesperson', async () => {
    role.current = 'commercial';
    stubApi();
    renderWith(<ProposalsPage />);
    expect(await screen.findByText('TerraCore rollout')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeInTheDocument();
  });

  it('starts a contract renewal', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderWith(<ContractsPage />);
    expect(await screen.findByText('Renewal due')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start renewal' }));
    expect(
      await screen.findByText('The renewal opportunity is open in Sales.'),
    ).toBeInTheDocument();
    expect(calls.some((call) => call.url === '/api/v1/commercial/contracts/5/renew/')).toBe(true);
  });
});
