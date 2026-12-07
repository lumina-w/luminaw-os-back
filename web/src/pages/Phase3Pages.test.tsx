import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type {
  AccessReview,
  DeployRequest,
  DesignReview,
  EngineeringHistoryRow,
  IntegrationCatalogRow,
  Vulnerability,
} from '@/types/api';
import { DesignReviewsPage } from '@/pages/DesignPages';
import { EngineeringHistoryPage } from '@/pages/EngineeringPages';
import { IntegrationLimitsPage } from '@/pages/GovernancePages';
import { DeploysPage } from '@/pages/OperationsPages';
import { AccessReviewsPage, VulnerabilitiesPage } from '@/pages/SecurityPages';

const role = { current: 'owner' };
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: role.current } } }),
}));

type Call = { url: string; method: string; body: unknown };

const history: EngineeringHistoryRow = {
  id: 1,
  repository: 'lumina-w/okroot-back',
  url: 'https://github.com/lumina-w/okroot-back',
  product: 'OKRoot',
  ci_status: 'failure',
  latest_release: { tag: 'v1.4.0', at: '2026-11-30T10:00:00Z', url: 'https://x' },
  environments: {
    production: { status: 'success', ref: 'main', at: '2026-12-01T10:00:00Z', url: '' },
  },
  tests: [{ date: '2026-12-04', passed: 1, failed: 1, failing: ['lint'] }],
  standards: { passed: 2, failed: 1 },
  open_debt: 3,
};

const pending: DeployRequest = {
  id: 5,
  workflow: 2,
  workflow_name: 'Deploy production',
  repository_name: 'lumina-w/okroot-back',
  environment: 'production',
  kind: 'deploy',
  ref: 'v1.4.0',
  reason: 'Release',
  status: 'pending',
  requested_by_name: 'Alex Rivera',
  approved_by_name: null,
  approved_at: null,
  task: null,
  dispatched_at: null,
  error: '',
  created_at: '2026-12-04T10:00:00Z',
};

const vulnerability: Vulnerability = {
  id: 7,
  source: 'github',
  audit: null,
  product: null,
  product_name: null,
  repository: 1,
  repository_name: 'lumina-w/okroot-back',
  title: 'Prototype pollution',
  detail: '',
  url: '',
  severity: 'critical',
  status: 'open',
  owner: 1,
  owner_name: 'Alex Rivera',
  due_on: '2026-12-01',
  overdue: true,
  task: null,
  resolution: '',
  opened_at: '2026-11-24T10:00:00Z',
  closed_at: null,
};

const review: AccessReview = {
  id: 3,
  status: 'open',
  started_by_name: 'Alex Rivera',
  started_at: '2026-12-04T10:00:00Z',
  completed_at: null,
  pending: 1,
  items: [
    {
      id: 11,
      subject: 'agent',
      subject_id: 4,
      label: 'Finance',
      access: 'Lúmina OS worker; capability: finance',
      last_seen_at: null,
      decision: 'pending',
      note: '',
    },
  ],
};

const design: DesignReview = {
  id: 9,
  product: null,
  product_name: null,
  objective: null,
  objective_title: null,
  kind: 'accessibility',
  title: 'Checkout',
  request: 'Card form',
  url: '',
  status: 'requested',
  summary: '',
  findings: [],
  requirements: [],
  written_by_agent: false,
  approved_by_name: null,
  approved_at: null,
  created_at: '2026-12-04T10:00:00Z',
};

const integration: IntegrationCatalogRow = {
  id: 2,
  name: 'Vercel',
  kind: 'vercel',
  product: null,
  enabled: true,
  scopes: ['deployments:read'],
  health: 'ok',
  health_detail: '',
  last_checked_at: null,
  rate_limit_remaining: null,
  rate_limit_reset_at: null,
  consumption: { limit: '1000.00', used: '850.00', unit: 'requests', share: 0.85 },
  credential: {
    name: 'Vercel token',
    location: 'env:VERCEL_TOKEN',
    rotated_at: '2026-01-01',
    rotation_due: '2026-04-01',
    overdue: true,
  },
  credential_ref: 'env:VERCEL_TOKEN',
};

function stubApi(routes: Record<string, unknown>, posts: Record<string, unknown> = {}) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      calls.push({ url, method, body: init.body ? JSON.parse(String(init.body)) : null });
      const payload =
        url === '/api/v1/auth/csrf/'
          ? { csrfToken: 'token' }
          : method === 'GET'
            ? (routes[url] ?? [])
            : (posts[url] ?? {});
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

describe('Phase 3 screens', () => {
  beforeEach(() => {
    window.localStorage.clear();
    role.current = 'owner';
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('shows each repository with its release, deployments, tests and standards', async () => {
    stubApi({ '/api/v1/engineering/history/': [history] });
    renderWith(<EngineeringHistoryPage />);
    expect(await screen.findByText('lumina-w/okroot-back')).toBeInTheDocument();
    expect(screen.getByText('1 passing, 1 failing')).toBeInTheDocument();
    expect(screen.getByText('Failing: lint')).toBeInTheDocument();
    expect(screen.getByText('2 met, 1 drifting')).toBeInTheDocument();
  });

  it('lets the owner approve a production deploy', async () => {
    const calls = stubApi({ '/api/v1/platform/deploys/': [pending] });
    const user = userEvent.setup();
    renderWith(<DeploysPage />);
    expect(await screen.findByText('Waiting for approval')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(calls.some((call) => call.url === '/api/v1/platform/deploys/5/approve/')).toBe(true),
    );
  });

  it('shows no approval to a read-only user', async () => {
    role.current = 'read_only';
    stubApi({ '/api/v1/platform/deploys/': [pending] });
    renderWith(<DeploysPage />);
    expect(await screen.findByText('Waiting for approval')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });

  it('asks for a reason before accepting the risk of a vulnerability', async () => {
    const calls = stubApi({ '/api/v1/security/vulnerabilities/': [vulnerability] });
    const user = userEvent.setup();
    renderWith(<VulnerabilitiesPage />);
    expect(await screen.findByText(/Was due/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Accept the risk' }));
    await user.type(await screen.findByRole('textbox', { name: /Reason/ }), 'Internal only');
    const buttons = screen.getAllByRole('button', { name: 'Accept the risk' });
    await user.click(buttons[buttons.length - 1]);
    await waitFor(() => {
      const call = calls.find((item) => item.url.endsWith('/7/accept-risk/'));
      expect(call?.body).toEqual({ resolution: 'Internal only' });
    });
  });

  it('keeps the review open until every entry is decided', async () => {
    stubApi({ '/api/v1/security/access-reviews/': [review] });
    renderWith(<AccessReviewsPage />);
    expect(await screen.findByText('Agent: Finance')).toBeInTheDocument();
    expect(screen.getByText('1 entries to decide')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Complete and apply' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('reports why the design agent could not run', async () => {
    stubApi(
      { '/api/v1/design/reviews/': [design] },
      {
        '/api/v1/design/reviews/9/draft/': {
          task: 1,
          queued: false,
          status: 'failed',
          error: 'No worker agent has this capability yet. Register one in AI agents.',
        },
      },
    );
    const user = userEvent.setup();
    renderWith(<DesignReviewsPage />);
    await user.click(await screen.findByRole('button', { name: 'Ask the design agent' }));
    expect(
      await screen.findByText(
        'No worker agent has this capability yet. Register one in AI agents.',
      ),
    ).toBeInTheDocument();
  });

  it('shows consumption against the limit and an overdue credential', async () => {
    stubApi({ '/api/v1/hub/catalog/': [integration] });
    renderWith(<IntegrationLimitsPage />);
    expect(await screen.findByText('850.00 of 1000.00 requests')).toBeInTheDocument();
    expect(screen.getByText(/Rotation overdue since/)).toBeInTheDocument();
  });
});
