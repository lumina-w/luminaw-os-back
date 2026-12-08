import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { Agent } from '@/types/api';
import { emptySpec } from '@/components/agents/AgentSpecFields';
import { AgentsPage } from '@/pages/AgentsPage';

const agent: Agent = {
  id: 3,
  user: 12,
  name: 'Docs bot',
  description: 'Keeps tools tidy',
  role: 'development',
  products: [2],
  sections: ['catalog', 'technical'],
  can_request_changes: true,
  status: 'active',
  tokens: [
    {
      id: 5,
      label: 'ci',
      prefix: 'los_abcdefgh',
      created_at: '2026-12-04T15:00:00Z',
      last_used_at: null,
      revoked_at: null,
    },
  ],
  created_at: '2026-12-04T15:00:00Z',
  ...emptySpec,
  paused: false,
  paused_at: null,
  indicators: {
    runs: 0,
    succeeded: 0,
    failed: 0,
    success_rate: null,
    month_runs: 0,
    month_cost_usd: '0.0000',
    total_cost_usd: '0.0000',
    avg_duration_ms: null,
    open_tasks: 0,
  },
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
          : url === '/api/v1/agents/'
            ? [agent]
            : url === '/api/v1/products/'
              ? [{ id: 2, name: 'TerraCore' }]
              : url === '/api/v1/agents/3/tokens/'
                ? { ...agent.tokens[0], id: 6, label: 'nightly', token: 'los_secret-value' }
                : { ...agent.tokens[0], revoked_at: '2026-12-04T16:00:00Z' };
      return {
        ok: true,
        status: method === 'POST' && url.endsWith('/tokens/') ? 201 : 200,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
      };
    }),
  );
  return calls;
}

describe('AgentsPage', () => {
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
          <AgentsPage />
        </LanguageProvider>
      </ThemeProvider>,
    );
  }

  it('lists agents with their scope and tokens, and shows a new token once', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Docs bot' })).toBeInTheDocument();
    // The closed registration dialog also lists products as checkboxes.
    expect(screen.getAllByText('TerraCore').length).toBeGreaterThan(1);
    expect(screen.getByText('ci (los_abcdefgh...)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Issue token' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'nightly');
    await user.click(within(dialog).getByRole('button', { name: 'Issue token' }));
    expect(await screen.findByText('los_secret-value')).toBeInTheDocument();
    const post = calls.find((call) => call.url === '/api/v1/agents/3/tokens/');
    expect(JSON.parse(post?.body ?? '{}')).toEqual({ label: 'nightly' });
  });

  it('revokes a token', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Revoke ci' }));
    await waitFor(() =>
      expect(calls.some((call) => call.url === '/api/v1/agents/3/tokens/5/revoke/')).toBe(true),
    );
  });
});
