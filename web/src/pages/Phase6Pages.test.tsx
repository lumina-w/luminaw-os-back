import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type {
  AICostReport,
  AutonomyScorecards,
  PromotionRecord,
  Scorecard,
  WorkflowOverview,
} from '@/types/api';
import { AICostsPage, AutonomyPage, PromotionsPage, WorkflowsPage } from '@/pages/AutonomyPages';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: 'owner' } } }),
}));

type Call = { url: string; method: string; body: unknown };

const card: Scorecard = {
  start: '2026-10-06',
  end: '2026-12-04',
  runs: 24,
  succeeded: 23,
  failed: 1,
  success_rate: 0.9583,
  cost_usd: '2.4000',
  cost_per_success_usd: '0.1043',
  cost_per_outcome_usd: '0.4000',
  input_tokens: 1000,
  output_tokens: 500,
  cache_read_tokens: 0,
  reviews: 6,
  average_score: 4.5,
  accepted: 6,
  corrected: 0,
  rejected: 0,
  interventions: 0,
  correction_rate: 0,
};

const scorecards: AutonomyScorecards = {
  days: 60,
  agents: [
    {
      id: 3,
      name: 'Marketer',
      department: 'marketing',
      runtime: 'worker',
      capability: 'marketing',
      autonomy_level: 2,
      paused: false,
      model: '',
      budget_per_month_usd: null,
      daily_run_limit: null,
      scorecard: card,
      next_level: {
        level: 3,
        eligible: true,
        checks: [{ key: 'min_runs', required: 20, actual: 24, ok: true }],
        scorecard: card,
      },
      open_promotion: null,
    },
  ],
};

const promotion: PromotionRecord = {
  id: 8,
  agent: 3,
  agent_name: 'Marketer',
  from_level: 2,
  to_level: 3,
  status: 'requested',
  justification: 'Clean drafts',
  evidence: { eligible: false },
  budget_per_run_usd: null,
  budget_per_month_usd: '20.00',
  daily_run_limit: 30,
  expires_on: null,
  override_reason: '',
  decision_note: '',
  requested_by_name: 'Alex',
  decided_by_name: null,
  decided_at: null,
  reverted_at: null,
  revert_reason: '',
  created_at: '2026-12-04T10:00:00Z',
};

const costs: AICostReport = {
  month: '2026-12-01',
  spend_usd: '9.00',
  budget_usd: '50.00',
  budget_share: 0.18,
  cache_read_tokens: 12000,
  cache_saving_usd: '0.04',
  agents: [],
  by_action: [{ action: 'agents.draft_content', spend_usd: '6.00', runs: 12 }],
  by_model: [],
  suggestions: [
    {
      action: 'agents.draft_content',
      model: 'claude-opus-5-5',
      suggested_model: 'claude-sonnet-5-5',
      runs: 12,
      success_rate: 1,
      average_score: null,
      spend_usd: '6.00',
      estimated_saving_usd: '3.00',
    },
  ],
  models: ['claude-haiku-5-5', 'claude-sonnet-5-5'],
};

const workflows: WorkflowOverview = {
  catalog: [
    {
      key: 'cancellation_recovery',
      label: 'Cancellation',
      description: 'Analysis, revenue impact, recovery and result.',
      inputs: { cancellation: { type: 'int', label: 'Cancellation', required: true } },
    },
  ],
  runs: [],
};

function stubApi(routes: Record<string, unknown>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      calls.push({ url, method, body: init.body ? JSON.parse(String(init.body)) : null });
      const key = Object.keys(routes).find((route) => url.startsWith(route));
      const payload =
        url === '/api/v1/auth/csrf/'
          ? { csrfToken: 'token' }
          : method === 'GET'
            ? key
              ? routes[key]
              : []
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

async function submitDialog(user: ReturnType<typeof userEvent.setup>, label: string) {
  const buttons = screen.getAllByRole('button', { name: label });
  await user.click(buttons[buttons.length - 1]);
}

describe('Phase 6 screens', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('shows eligibility and requests a promotion with its limits', async () => {
    const calls = stubApi({ '/api/v1/autonomy/scorecards/': scorecards });
    const user = userEvent.setup();
    renderWith(<AutonomyPage />);
    expect(await screen.findByText('Eligible')).toBeInTheDocument();
    expect(screen.getByText('24 of 20')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Request promotion' }));
    await user.type(await screen.findByRole('textbox', { name: /Why/ }), 'Clean drafts');
    await user.type(screen.getByRole('spinbutton', { name: /Monthly budget/ }), '20');
    await user.type(screen.getByRole('spinbutton', { name: /Runs per day/ }), '30');
    await submitDialog(user, 'Request promotion');
    await waitFor(() => {
      const call = calls.find(
        (item) => item.url === '/api/v1/autonomy/promotions/' && item.method === 'POST',
      );
      expect(call?.body).toMatchObject({
        agent: 3,
        to_level: 3,
        justification: 'Clean drafts',
        budget_per_month_usd: '20',
        daily_run_limit: 30,
      });
    });
  });

  it('approves a promotion with the owner’s reason', async () => {
    const calls = stubApi({ '/api/v1/autonomy/promotions/': [promotion] });
    const user = userEvent.setup();
    renderWith(<PromotionsPage />);
    expect(await screen.findByText('Not eligible when requested')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await user.type(await screen.findByRole('textbox', { name: /Why approve it/ }), 'Pilot');
    await submitDialog(user, 'Approve');
    await waitFor(() => {
      const call = calls.find((item) => item.url === '/api/v1/autonomy/promotions/8/approve/');
      expect(call?.body).toMatchObject({ override_reason: 'Pilot' });
    });
  });

  it('routes a reliable action to the suggested cheaper model', async () => {
    const calls = stubApi({
      '/api/v1/autonomy/costs/': costs,
      '/api/v1/autonomy/model-routes/': [],
    });
    const user = userEvent.setup();
    renderWith(<AICostsPage />);
    expect(await screen.findByText('9.00 USD')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Use claude-sonnet-5-5' }));
    await waitFor(() => {
      const call = calls.find(
        (item) => item.url === '/api/v1/autonomy/model-routes/' && item.method === 'POST',
      );
      expect(call?.body).toEqual({
        action: 'agents.draft_content',
        model: 'claude-sonnet-5-5',
        enabled: true,
      });
    });
  });

  it('starts a workflow with its inputs', async () => {
    const calls = stubApi({ '/api/v1/autonomy/workflows/': workflows });
    const user = userEvent.setup();
    renderWith(<WorkflowsPage />);
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    await user.type(await screen.findByRole('spinbutton', { name: /Cancellation/ }), '5');
    await submitDialog(user, 'Start');
    await waitFor(() => {
      const call = calls.find(
        (item) => item.url === '/api/v1/autonomy/workflows/' && item.method === 'POST',
      );
      expect(call?.body).toEqual({ template: 'cancellation_recovery', 'inputs.cancellation': '5' });
    });
  });
});
