import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { Objective } from '@/types/api';
import { BriefingPanel, ObjectivePlanPanel } from '@/pages/OrchestrationPages';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: 'owner' } } }),
}));

const objective: Objective = {
  id: 4,
  title: 'Export invoices',
  description: '',
  status: 'proposed',
  product: null,
  product_name: null,
  created_by_name: 'Owner',
  created_at: '2026-12-04T15:00:00Z',
  updated_at: '2026-12-04T15:00:00Z',
  completed_at: null,
  task_total: 0,
  task_done: 0,
  plan_run: 9,
  report: '',
  plan: {
    summary: 'Backend first, then the button.',
    tasks: [
      {
        key: 't1',
        title: 'Add CSV endpoint',
        description: 'Backend',
        department: 'engineering',
        agent: 'Dev agent',
        acceptance_criteria: ['CSV downloads'],
        depends_on: [],
      },
      {
        key: 't2',
        title: 'Add button',
        description: 'Frontend',
        department: 'engineering',
        agent: null,
        acceptance_criteria: ['Button visible'],
        depends_on: ['t1'],
      },
    ],
  },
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
          : url.endsWith('/approve-plan/')
            ? { tasks: 2, dispatched: [11], objective: { ...objective, status: 'running' } }
            : url === '/api/v1/briefings/'
              ? [
                  {
                    id: 1,
                    date: '2026-12-04',
                    summary: 'CI is red on TerraCore',
                    facts: {},
                    emailed_to: [],
                    written_by_agent: true,
                    created_at: '2026-12-04T11:00:00Z',
                  },
                ]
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

describe('Orchestration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('shows the proposed plan and approves it', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    const changed = vi.fn();
    renderWith(<ObjectivePlanPanel objective={objective} onChanged={changed} />);
    expect(screen.getByText('t1. Add CSV endpoint')).toBeInTheDocument();
    expect(screen.getByText('Waits for t1')).toBeInTheDocument();
    expect(screen.getByText('A person')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve plan' }));
    await waitFor(() => expect(changed).toHaveBeenCalled());
    expect(calls.some((call) => call.url === '/api/v1/objectives/4/approve-plan/')).toBe(true);
    expect(
      await screen.findByText('Plan approved: 2 tasks created, 1 sent to agents.'),
    ).toBeInTheDocument();
  });

  it('shows the latest briefing', async () => {
    stubApi();
    renderWith(<BriefingPanel />);
    expect(await screen.findByText('CI is red on TerraCore')).toBeInTheDocument();
    expect(screen.getByText('Written by the operations agent')).toBeInTheDocument();
  });
});
