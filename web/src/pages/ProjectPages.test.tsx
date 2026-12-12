import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { ClientProject, Sprint, SprintBoard, Story } from '@/types/api';
import { BacklogPage, SprintsPage } from '@/pages/ProjectPages';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: 'owner' } } }),
}));

const project: ClientProject = {
  id: 4,
  name: 'Finca Norte: Custom Software',
  client: 1,
  client_name: 'Finca Norte',
  opportunity: 2,
  contract: null,
  product: null,
  product_name: null,
  service: 3,
  service_name: 'Custom Software',
  status: 'active',
  description: '',
  requirements: 'Inventory app',
  start_date: '2026-12-01',
  target_date: null,
  sprint_length_days: 14,
  budget: '40000000.00',
  currency: 'COP',
  estimated_hours: null,
  hourly_cost: null,
  repository_names: [],
  active_sprint: 8,
};

const story: Story = {
  id: 12,
  project: 4,
  task: 30,
  title: 'Register a harvest',
  description: 'As a farmer I want to register a harvest',
  status: 'todo',
  assignee: null,
  assignee_name: 'Dev agent',
  sprint: null,
  acceptance_criteria: ['Saves the weight'],
  points: 3,
  estimate_hours: null,
  actual_hours: null,
  rank: 1,
  written_by_agent: true,
};

const sprint: Sprint = {
  id: 8,
  project: 4,
  number: 1,
  goal: 'First harvest flow',
  start_date: '2026-12-01',
  end_date: '2026-12-14',
  status: 'active',
  review_notes: '',
  went_well: '',
  to_improve: '',
  action_items: '',
  closed_at: null,
  points_planned: 8,
  points_done: 3,
  report: null,
};

const board: SprintBoard = { todo: [], in_progress: [], blocked: [], done: [story] };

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
          : url === '/api/v1/projects/'
            ? [project]
            : url.startsWith('/api/v1/project-stories/') && method === 'GET'
              ? [story]
              : url.startsWith('/api/v1/project-sprints/?')
                ? [sprint]
                : url.endsWith('/board/')
                  ? board
                  : url.endsWith('/write-stories/')
                    ? { queued: false, status: 'done', stories: [12] }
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
    <MemoryRouter>
      <ThemeProvider>
        <LanguageProvider>{node}</LanguageProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('Client projects', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('shows the backlog and asks the product agent for stories', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderWith(<BacklogPage />);
    expect(await screen.findByText('Register a harvest')).toBeInTheDocument();
    expect(screen.getByText('Written by the product agent')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ask the product agent for stories' }));
    await waitFor(() =>
      expect(calls.some((call) => call.url === '/api/v1/projects/4/write-stories/')).toBe(true),
    );
  });

  it('opens the board of the active sprint', async () => {
    stubApi();
    const user = userEvent.setup();
    renderWith(<SprintsPage />);
    expect(await screen.findByText('Sprint 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sprint review' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Board' }));
    expect(await screen.findByText('Done (1)')).toBeInTheDocument();
    expect(screen.getByText('Register a harvest')).toBeInTheDocument();
  });
});
