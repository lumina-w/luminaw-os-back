import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { Task, TaskDetail, WorkCatalog } from '@/types/api';
import { TasksPage } from '@/pages/TasksPage';

const session = vi.hoisted(() => ({ user: { id: 5, role: 'development' } }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: session.user } }),
}));

const task: Task = {
  id: 9,
  title: 'Write the release notes',
  description: 'For OKroot 2.0',
  objective: null,
  objective_title: null,
  department: 'engineering',
  product: 2,
  product_name: 'TerraCore',
  assignee: 5,
  assignee_name: 'Dana Dev',
  assignee_kind: 'human',
  priority: 'high',
  status: 'in_progress',
  due_date: '2026-12-10',
  depends_on: [],
  dependencies: [],
  evidence: [],
  automated: false,
  action: '',
  params: {},
  result: null,
  max_attempts: 3,
  attempts: 0,
  next_attempt_at: null,
  schedule: null,
  trigger: null,
  event: null,
  created_by_name: 'Owner',
  created_at: '2026-12-04T15:00:00Z',
  updated_at: '2026-12-04T15:00:00Z',
  completed_at: null,
  completed_by_name: null,
  external_ref: '',
  can: { edit: false, start: false, block: true, complete: true, cancel: false, retry: false },
};

const detail: TaskDetail = { ...task, runs: [], history: [] };

const catalog: WorkCatalog = {
  events: [],
  actions: [],
  departments: [{ value: 'engineering', label: 'Engineering' }],
  priorities: [{ value: 'high', label: 'High' }],
  assignees: [],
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
              : url.startsWith('/api/v1/tasks/?')
                ? [task]
                : url === '/api/v1/tasks/9/complete/'
                  ? {
                      ...detail,
                      status: 'done',
                      evidence: [{ label: 'PR', url: 'https://github.com/x/y/pull/1' }],
                      can: { ...task.can, complete: false, block: false },
                    }
                  : detail;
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

describe('TasksPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  function renderPage() {
    render(
      <ThemeProvider>
        <LanguageProvider>
          <TasksPage view="mine" />
        </LanguageProvider>
      </ThemeProvider>,
    );
  }

  it('lists my open tasks and hides creation from a collaborator', async () => {
    const calls = stubApi();
    renderPage();
    expect(await screen.findByText('Write the release notes')).toBeInTheDocument();
    expect(calls.some((call) => call.url === '/api/v1/tasks/?mine=1&open=1')).toBe(true);
    expect(screen.queryByRole('button', { name: 'New task' })).not.toBeInTheDocument();
  });

  it('completes an assigned task with evidence', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Open Write the release notes' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('button', { name: 'Complete' }));
    await user.type(within(dialog).getByLabelText('Evidence name'), 'PR');
    await user.type(
      within(dialog).getByLabelText('Evidence link'),
      'https://github.com/x/y/pull/1',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Complete' }));

    await waitFor(() =>
      expect(calls.find((call) => call.url === '/api/v1/tasks/9/complete/')).toBeDefined(),
    );
    const sent = calls.find((call) => call.url === '/api/v1/tasks/9/complete/');
    expect(sent?.method).toBe('POST');
    expect(JSON.parse(sent?.body ?? '{}')).toEqual({
      evidence: [{ label: 'PR', url: 'https://github.com/x/y/pull/1' }],
      note: '',
    });
    expect(await within(dialog).findByRole('link', { name: 'PR' })).toBeInTheDocument();
  });
});
