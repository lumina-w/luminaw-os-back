import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { Run, Schedule, WorkCatalog } from '@/types/api';
import { RunsPage, SchedulesPage } from '@/pages/AutomationsPages';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: 'owner' } } }),
}));

const schedule: Schedule = {
  id: 4,
  name: 'Refresh TerraCore',
  cron: '0 * * * *',
  enabled: true,
  next_run_at: '2026-12-04T16:00:00Z',
  last_run_at: null,
  created_at: '2026-12-04T15:00:00Z',
  task_title: 'Refresh',
  task_description: '',
  department: 'operations',
  product: null,
  assignee: null,
  priority: 'medium',
  action: 'integrations.refresh_product',
  params: { product: 2 },
  max_attempts: 3,
  product_name: null,
  assignee_name: null,
};

const failedRun: Run = {
  id: 1,
  task: 30,
  task_title: 'Refresh',
  attempt: 2,
  action: 'integrations.refresh_product',
  status: 'failed',
  started_at: '2026-12-04T15:00:00Z',
  finished_at: '2026-12-04T15:00:01Z',
  duration_ms: 1000,
  output: null,
  error: 'The producer answered network_error.',
  agent: null,
  agent_name: null,
  source: 'queue',
  model: '',
  input_tokens: 0,
  output_tokens: 0,
  cost_usd: '0.0000',
  external_id: '',
  url: '',
  evidence: [],
  logs: '',
  interventions: [],
  cancel_requested: false,
};

const catalog: WorkCatalog = {
  events: [{ name: 'task.completed', description: 'A task was marked done.' }],
  actions: [
    {
      name: 'integrations.refresh_product',
      label: 'Refresh product data',
      description: '',
      params: [{ name: 'product', kind: 'product', label: 'Product', required: true }],
    },
  ],
  departments: [{ value: 'operations', label: 'Operations' }],
  priorities: [{ value: 'medium', label: 'Medium' }],
  assignees: [{ id: 1, name: 'Owner', kind: 'human' }],
};

const queuedTask = {
  id: 31,
  title: 'Refresh',
  description: '',
  objective_title: null,
  department: 'operations',
  product_name: null,
  assignee_name: null,
  assignee_kind: null,
  priority: 'medium',
  status: 'queued',
  due_date: null,
  dependencies: [],
  evidence: [],
  automated: true,
  action: 'integrations.refresh_product',
  result: null,
  max_attempts: 3,
  attempts: 0,
  next_attempt_at: null,
  runs: [],
  history: [],
  can: { edit: true, start: false, block: false, complete: false, cancel: true, retry: false },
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
          : url === '/api/v1/work/catalog/'
            ? catalog
            : url === '/api/v1/products/'
              ? [{ id: 2, name: 'TerraCore' }]
              : url === '/api/v1/schedules/' && method === 'GET'
                ? [schedule]
                : url.startsWith('/api/v1/runs/')
                  ? [failedRun]
                  : url === '/api/v1/schedules/4/run/'
                    ? { id: 31 }
                    : url === '/api/v1/tasks/31/'
                      ? queuedTask
                      : schedule;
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

function renderWithProviders(node: React.ReactNode) {
  render(
    <ThemeProvider>
      <LanguageProvider>{node}</LanguageProvider>
    </ThemeProvider>,
  );
}

describe('Automations', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('shows a schedule and runs it now', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderWithProviders(<SchedulesPage />);
    expect(await screen.findByText('Refresh TerraCore')).toBeInTheDocument();
    expect(screen.getByText('0 * * * *')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Run now Refresh TerraCore' }));
    await waitFor(() =>
      expect(
        calls.some((call) => call.url === '/api/v1/schedules/4/run/' && call.method === 'POST'),
      ).toBe(true),
    );
    expect(await screen.findByRole('button', { name: 'Cancel task' })).toBeInTheDocument();
  });

  it('creates a schedule with the action params', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderWithProviders(<SchedulesPage />);
    await user.click(await screen.findByRole('button', { name: 'New schedule' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Name/), 'Nightly');
    await user.type(within(dialog).getByLabelText(/^Cron/), '0 2 * * *');
    await user.type(within(dialog).getByLabelText(/^Title/), 'Refresh nightly');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    await waitFor(() =>
      expect(
        calls.find((call) => call.url === '/api/v1/schedules/' && call.method === 'POST'),
      ).toBeDefined(),
    );
    const sent = calls.find((call) => call.url === '/api/v1/schedules/' && call.method === 'POST');
    expect(JSON.parse(sent?.body ?? '{}')).toMatchObject({
      name: 'Nightly',
      cron: '0 2 * * *',
      task_title: 'Refresh nightly',
      action: '',
    });
  });

  it('lists failed runs with their error', async () => {
    const calls = stubApi();
    renderWithProviders(<RunsPage />);
    expect(await screen.findByText('The producer answered network_error.')).toBeInTheDocument();
    expect(calls.some((call) => call.url === '/api/v1/runs/?limit=200&source=queue')).toBe(true);
  });
});
