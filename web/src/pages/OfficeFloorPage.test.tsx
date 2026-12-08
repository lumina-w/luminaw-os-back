import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { AgentMessage, OfficeFloor } from '@/types/api';
import { OfficeFloorPage } from '@/pages/OfficeFloorPage';

const role = { current: 'owner' };
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: role.current } } }),
}));

const accepted: AgentMessage = {
  id: 2,
  agent: 1,
  agent_name: 'Dev',
  direction: 'from_agent',
  kind: 'accepted',
  text: '',
  params: { issue: 'lumina-w/okroot-back#41' },
  author: null,
  task: 7,
  run: 3,
  url: 'https://github.com/lumina-w/okroot-back/issues/41',
  created_at: '2026-12-04T14:59:50Z',
};

const floor: OfficeFloor = {
  generated_at: '2026-12-04T15:00:00Z',
  agents_paused: false,
  agents: [
    {
      id: 1,
      name: 'Dev',
      job_title: 'Software developer',
      avatar: 'blue',
      department: 'engineering',
      runtime: 'github',
      hands_off_to: 2,
      default_repository: '',
      state: 'working',
      run: {
        id: 3,
        title: 'Add a CSV export',
        url: 'https://github.com/lumina-w/okroot-back/actions/runs/1',
        status: 'running',
        started_at: '2026-12-04T14:59:00Z',
        repository: 'lumina-w/okroot-back',
      },
    },
    {
      id: 2,
      name: 'QA',
      job_title: 'QA engineer',
      avatar: 'teal',
      department: 'engineering',
      runtime: 'github',
      hands_off_to: null,
      default_repository: '',
      state: 'idle',
      run: null,
    },
  ],
  messages: [accepted],
  repositories: ['lumina-w/okroot-back'],
};

describe('Office floor', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    role.current = 'owner';
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
    fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      let payload: unknown = [];
      if (url === '/api/v1/office/floor/') payload = floor;
      else if (url === '/api/v1/auth/csrf/') payload = { csrfToken: 'token' };
      else if (url.endsWith('/messages/') && init?.method === 'POST') payload = { id: 9 };
      else if (url === '/api/v1/office/agents/1/messages/') payload = [accepted];
      return {
        ok: true,
        status: init?.method === 'POST' ? 201 : 200,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
      };
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  function renderPage() {
    render(
      <ThemeProvider>
        <LanguageProvider>
          <OfficeFloorPage />
        </LanguageProvider>
      </ThemeProvider>,
    );
  }

  it('draws every agent at its desk and the latest message in the channel and bubble', async () => {
    renderPage();
    expect(
      await screen.findByRole('button', { name: /Talk to Dev\. Software developer\. Working/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Talk to QA\. QA engineer\. At the desk/ }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText('Got it. I opened lumina-w/okroot-back#41 and will start shortly.'),
    ).toHaveLength(2);
  });

  it('opens the conversation with an agent and sends it a message', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Talk to Dev/ }));
    expect(await screen.findByText('Conversation with Dev')).toBeInTheDocument();
    expect(screen.getByText('Now: Add a CSV export')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Use the CSV helper' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/office/agents/1/messages/',
        expect.objectContaining({ method: 'POST' }),
      ),
    );
    const post = fetchMock.mock.calls.find(
      ([url, init]) => url === '/api/v1/office/agents/1/messages/' && init?.method === 'POST',
    );
    expect(JSON.parse(post![1].body as string)).toEqual({
      text: 'Use the CSV helper',
      repository: '',
    });
  });

  it('offers the current task or another repository while the agent works', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Talk to Dev/ }));
    expect(
      await screen.findByText(/Keep the current task to give it an instruction/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Repository')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Fix the login' } });
    expect(screen.getByRole('button', { name: 'Send' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('requires a repository for an idle agent', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Talk to QA/ }));
    await screen.findByText('Conversation with QA');
    fireEvent.change(screen.getByLabelText(/Message/), {
      target: { value: 'Validate the export' },
    });
    expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('lets read-only users watch without talking', async () => {
    role.current = 'read_only';
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Talk to QA/ }));
    expect(await screen.findByText('Only the owner gives work to agents.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Message')).not.toBeInTheDocument();
  });
});
