import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { OfficeOverview } from '@/types/api';
import { DepartmentsPage, OfficeLivePage } from '@/pages/OfficePages';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: 'owner' } } }),
}));

const office: OfficeOverview = {
  generated_at: '2026-12-04T15:00:00Z',
  agents_paused: false,
  counters: { active_agents: 2, tasks_in_progress: 5, completed_today: 3, pending_approvals: 1 },
  active_runs: [],
  departments: [
    {
      key: 'engineering',
      label: 'Engineering',
      agents: [{ id: 1, name: 'Dev agent', paused: false, working: true, autonomy_level: 2 }],
      people: [{ id: 4, name: 'Dana Dev' }],
      tasks_in_progress: 2,
      tasks_open: 4,
      completed_today: 1,
    },
  ],
  feed: [
    {
      id: 'event-1',
      kind: 'event',
      name: 'task.completed',
      at: '2026-12-04T14:59:00Z',
      actor: 'Dana Dev',
      product: 'TerraCore',
      payload: { title: 'Ship billing' },
    },
  ],
};

describe('Virtual office', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        const payload = url === '/api/v1/office/' ? office : [];
        return {
          ok: true,
          status: 200,
          json: async () => payload,
          text: async () => JSON.stringify(payload),
        };
      }),
    );
  });

  function renderWith(node: React.ReactNode) {
    render(
      <ThemeProvider>
        <LanguageProvider>{node}</LanguageProvider>
      </ThemeProvider>,
    );
  }

  it('shows the live counters and the activity feed', async () => {
    renderWith(<OfficeLivePage />);
    expect(await screen.findByText('Tasks in progress')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(
      screen.getByText(/A task is done · Ship billing · Dana Dev · TerraCore/),
    ).toBeInTheDocument();
  });

  it('lists each department with its agents and people', async () => {
    renderWith(<DepartmentsPage />);
    expect(await screen.findByText('Dev agent · Working')).toBeInTheDocument();
    expect(screen.getByText('Dana Dev')).toBeInTheDocument();
    expect(screen.getByText('2 in progress')).toBeInTheDocument();
  });
});
