import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type {
  CancellationRecord,
  ContentItem,
  MarketingAttribution,
  MarketingOverview,
  OnboardingRecord,
  Ticket,
} from '@/types/api';
import { CancellationsPage, OnboardingPage, TicketsPage } from '@/pages/CustomerSuccessPages';
import { ContentCalendarPage, MarketingOverviewPage } from '@/pages/MarketingPages';

const role = { current: 'owner' };
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: role.current } } }),
}));

type Call = { url: string; method: string; body: unknown };

const piece: ContentItem = {
  id: 7,
  campaign: 2,
  campaign_name: 'Q4 launch',
  product: 3,
  product_name: 'TerraCore',
  channel: 'linkedin',
  kind: 'post',
  social_account: null,
  social_account_label: null,
  title: 'Harvest season',
  brief: 'Invite farms',
  body: 'La cosecha empieza.',
  keyword: '',
  language: 'es',
  scheduled_for: '2026-12-10T14:00:00Z',
  status: 'in_review',
  drafted_by_agent: true,
  approved_by_name: null,
  approved_at: null,
  review_note: '',
  publish_task: null,
  publish_task_status: null,
  published_at: null,
  published_url: '',
  publish_error: '',
  created_at: '2026-12-04T10:00:00Z',
  updated_at: '2026-12-04T10:00:00Z',
};

const overview: MarketingOverview = {
  waiting_approval: 3,
  due_7d: 5,
  published_30d: 12,
  failed: 1,
  active_campaigns: 2,
  agent_publishes_alone: false,
  channels: [],
};

const attribution: MarketingAttribution = {
  start: '2026-09-06',
  end: '2026-12-04',
  campaigns: [
    {
      id: 2,
      name: 'Q4 launch',
      product: 'TerraCore',
      status: 'active',
      utm_campaign: 'q4-launch',
      spend_cop: '1000000.00',
      leads: 10,
      conversions: 2,
      signups: 4,
      paying_accounts: 1,
      opportunities: 1,
      won: 1,
      won_value_cop: '3000000.00',
      cost_per_lead_cop: '100000.00',
      cost_per_paying_account_cop: '1000000.00',
      return_on_spend: '3.00',
    },
  ],
  channels: [],
  signups_by_source: [{ source: 'linkedin', signups: 4 }],
};

const ticket: Ticket = {
  id: 9,
  product: 3,
  product_name: 'TerraCore',
  client: null,
  client_name: null,
  account: null,
  requester_name: 'Ana',
  requester_email: '',
  subject: 'No carga el reporte',
  body: 'El reporte no abre.',
  channel: 'email',
  category: 'bug',
  priority: 'high',
  status: 'open',
  assignee: null,
  assignee_name: null,
  first_response_due: '2026-12-04T14:00:00Z',
  resolution_due: '2026-12-05T10:00:00Z',
  first_responded_at: null,
  resolved_at: null,
  breached: false,
  overdue: true,
  engineering_task: null,
  engineering_task_status: null,
  incident: null,
  incident_title: null,
  triage_summary: 'Falla del reporte',
  suggested_reply: 'Estamos revisando.',
  triaged_by_agent: true,
  created_at: '2026-12-04T10:00:00Z',
  updated_at: '2026-12-04T10:00:00Z',
};

const onboarding: OnboardingRecord = {
  id: 4,
  product: 3,
  product_name: 'TerraCore',
  client: null,
  client_name: null,
  account: null,
  customer: 'Finca Norte',
  owner: null,
  owner_name: null,
  status: 'active',
  started_on: '2026-12-01',
  target_on: null,
  completed_on: null,
  notes: '',
  steps: [{ id: 11, position: 1, title: 'Crear la finca', due_on: null, done_at: null }],
  progress: { done: 0, total: 1 },
  created_at: '2026-12-01T10:00:00Z',
};

const cancellation: CancellationRecord = {
  id: 5,
  customer: 'Finca Norte',
  product: 3,
  product_name: 'TerraCore',
  client: 1,
  client_name: 'Finca Norte',
  account: 8,
  scheduled: false,
  reported_at: '2026-12-03T10:00:00Z',
  status: 'recovery',
  crm_updated_at: '2026-12-03T10:05:00Z',
  reason: '',
  analysis: 'Usaban poco el módulo.',
  recoverable: true,
  recovery_offer: 'Plan más pequeño',
  opportunity: 12,
  proposal: 6,
  proposal_status: 'pending',
  proposal_title: 'Volvamos',
  result_note: '',
  closed_at: null,
  created_at: '2026-12-03T10:00:00Z',
};

function stubApi(routes: Record<string, unknown>) {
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
            : {};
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

describe('Phase 5 screens', () => {
  beforeEach(() => {
    window.localStorage.clear();
    role.current = 'owner';
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('shows what waits for approval and what each campaign produced', async () => {
    stubApi({
      '/api/v1/marketing/overview/': overview,
      '/api/v1/marketing/attribution/': attribution,
    });
    renderWith(<MarketingOverviewPage />);
    expect(await screen.findByText('Q4 launch')).toBeInTheDocument();
    expect(screen.getByText('3.00x')).toBeInTheDocument();
    expect(screen.getByText(/100,000 COP/)).toBeInTheDocument();
    expect(screen.getByText(/waits for the owner/)).toBeInTheDocument();
  });

  it('lets the owner approve a piece and hides approval from salespeople', async () => {
    const calls = stubApi({ '/api/v1/marketing/content/?status=in_review': [piece] });
    const user = userEvent.setup();
    renderWith(<ContentCalendarPage review />);
    await user.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(calls.some((call) => call.url === '/api/v1/marketing/content/7/approve/')).toBe(true),
    );
  });

  it('keeps approval away from salespeople', async () => {
    role.current = 'commercial';
    stubApi({ '/api/v1/marketing/content/?status=in_review': [piece] });
    renderWith(<ContentCalendarPage review />);
    expect(await screen.findByText('Harvest season')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });

  it('records an internal note on a ticket as internal', async () => {
    const calls = stubApi({ '/api/v1/support/tickets/?open=true': [ticket] });
    const user = userEvent.setup();
    renderWith(<TicketsPage />);
    expect(await screen.findByText('Late')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send to engineering' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Internal note' }));
    await user.type(await screen.findByRole('textbox', { name: /Message/ }), 'Revisar logs');
    const buttons = screen.getAllByRole('button', { name: 'Internal note' });
    await user.click(buttons[buttons.length - 1]);
    await waitFor(() => {
      const call = calls.find((item) => item.url === '/api/v1/support/tickets/9/messages/');
      expect(call?.body).toEqual({ internal: true, body: 'Revisar logs' });
    });
  });

  it('marks an onboarding step done', async () => {
    const calls = stubApi({ '/api/v1/support/onboardings/': [onboarding] });
    const user = userEvent.setup();
    renderWith(<OnboardingPage />);
    expect(await screen.findByText('0 of 1 steps', { exact: false })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => {
      const call = calls.find((item) => item.url === '/api/v1/support/onboardings/4/step/');
      expect(call?.body).toEqual({ step: 11, done: true });
    });
  });

  it('shows the recovery proposal of a cancellation', async () => {
    stubApi({ '/api/v1/support/cancellations/': [cancellation] });
    renderWith(<CancellationsPage />);
    expect(
      await screen.findByText('Proposal: Volvamos (waiting for approval)'),
    ).toBeInTheDocument();
    expect(screen.getByText('Recoverable')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start recovery' })).not.toBeInTheDocument();
  });
});
