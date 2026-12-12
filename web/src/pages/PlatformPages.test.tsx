import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { CostSummary, InfraResource } from '@/types/api';
import { CostSummaryPage, ResourcesPage } from '@/pages/PlatformPages';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: 'owner' } } }),
}));

const site: InfraResource = {
  id: 3,
  product: 2,
  product_name: 'TerraCore',
  environment: 'production',
  kind: 'service',
  provider: 'hostinger',
  name: 'terracore.co',
  url: 'https://terracore.example/',
  identifier: '',
  monitored: true,
  notes: '',
  status: 'down',
  status_detail: 'HTTP 503',
  response_ms: 120,
  checked_at: '2026-12-04T15:00:00Z',
  certificate_expires_at: '2026-12-10T00:00:00Z',
  domain_expires_at: null,
  created_at: '2026-12-01T15:00:00Z',
};

const costs: CostSummary = {
  month: '2026-12-01',
  subscriptions_monthly: { USD: '30.00', COP: '50000.00' },
  by_category: { hosting: { USD: '30.00' } },
  by_product: { TerraCore: { USD: '10.00' } },
  ai_cost_usd: '0.42',
  ai_by_agent: [{ agent: 'Operations', runs: 3, cost_usd: '0.42' }],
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
          : url === '/api/v1/products/'
            ? [{ id: 2, name: 'TerraCore' }]
            : url === '/api/v1/platform/costs/'
              ? costs
              : url.startsWith('/api/v1/platform/resources/') && method === 'GET'
                ? [site]
                : method === 'POST'
                  ? site
                  : { departments: [], actions: [], events: [], priorities: [], assignees: [] };
      return {
        ok: true,
        status: method === 'POST' ? 201 : 200,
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

describe('Platform', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('shows live status and adds a resource', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderWith(<ResourcesPage view="status" />);
    expect(await screen.findByText('HTTP 503')).toBeInTheDocument();
    expect(screen.getByText('Down')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Check now terracore.co' }));
    await waitFor(() =>
      expect(calls.some((call) => call.url === '/api/v1/platform/resources/3/check/')).toBe(true),
    );
  });

  it('creates an inventory resource from the form', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderWith(<ResourcesPage view="inventory" />);
    await user.click(await screen.findByRole('button', { name: 'Add resource' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Name/), 'okroot.co');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    await waitFor(() =>
      expect(
        calls.find((call) => call.url === '/api/v1/platform/resources/' && call.method === 'POST'),
      ).toBeDefined(),
    );
    const sent = JSON.parse(
      calls.find((call) => call.url === '/api/v1/platform/resources/' && call.method === 'POST')!
        .body!,
    );
    expect(sent).toMatchObject({ name: 'okroot.co', kind: 'service', environment: 'production' });
  });

  it('sums the month per currency with the AI cost', async () => {
    stubApi();
    renderWith(<CostSummaryPage />);
    expect(await screen.findByText('30.00 USD + 50000.00 COP')).toBeInTheDocument();
    expect(screen.getByText('0.42')).toBeInTheDocument();
  });
});
