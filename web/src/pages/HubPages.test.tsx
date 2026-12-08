import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RunDetailDialog } from '@/components/work/RunDetailDialog';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { HubIntegration, Run } from '@/types/api';
import { HubIntegrationsPage } from '@/pages/HubPages';

const github: HubIntegration = {
  id: 1,
  name: 'GitHub',
  kind: 'github',
  product: null,
  product_name: null,
  product_source: null,
  scopes: ['issues:write'],
  credential_ref: 'env:GITHUB_APP_PRIVATE_KEY',
  enabled: true,
  health: 'unconfigured',
  health_detail: 'GitHub App credentials are not set.',
  last_checked_at: null,
  rate_limit_remaining: null,
  rate_limit_reset_at: null,
  notes: '',
  created_at: '2026-12-04T15:00:00Z',
};

const run: Run = {
  id: 8,
  task: 3,
  task_title: 'Add billing export',
  agent: 2,
  agent_name: 'Dev agent',
  source: 'github',
  attempt: 1,
  action: '',
  status: 'running',
  started_at: '2026-12-04T15:00:00Z',
  finished_at: null,
  duration_ms: null,
  output: null,
  error: '',
  model: '',
  input_tokens: 0,
  output_tokens: 0,
  cost_usd: '0.0000',
  external_id: '9001',
  url: 'https://github.com/lumina-w/okroot-back/actions/runs/9001',
  evidence: [],
  logs: '',
  interventions: [],
  cancel_requested: false,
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
          : url === '/api/v1/hub/integrations/'
            ? method === 'POST'
              ? github
              : [github]
            : url === '/api/v1/runs/8/'
              ? run
              : url === '/api/v1/runs/8/intervene/'
                ? {
                    ...run,
                    interventions: [{ by: 'Owner', at: '2026-12-04T15:01:00Z', text: 'Use CSV' }],
                  }
                : [];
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

function renderWith(node: React.ReactNode) {
  render(
    <ThemeProvider>
      <LanguageProvider>{node}</LanguageProvider>
    </ThemeProvider>,
  );
}

describe('Integration hub and runs', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('shows each integration with its health and credential reference', async () => {
    stubApi();
    renderWith(<HubIntegrationsPage />);
    expect(await screen.findByText('GitHub App credentials are not set.')).toBeInTheDocument();
    expect(screen.getByText('Not configured')).toBeInTheDocument();
    expect(screen.getByText('env:GITHUB_APP_PRIVATE_KEY')).toBeInTheDocument();
  });

  it('adds instructions to a running agent run', async () => {
    const calls = stubApi();
    const user = userEvent.setup();
    renderWith(<RunDetailDialog runId={8} onClose={() => undefined} onChanged={() => undefined} />);
    const dialog = await screen.findByRole('dialog');
    await user.type(await within(dialog).findByLabelText('Instructions for the agent'), 'Use CSV');
    await user.click(within(dialog).getByRole('button', { name: 'Add instructions' }));
    await waitFor(() =>
      expect(calls.find((call) => call.url === '/api/v1/runs/8/intervene/')).toBeDefined(),
    );
    expect(JSON.parse(calls.find((c) => c.url === '/api/v1/runs/8/intervene/')!.body!)).toEqual({
      text: 'Use CSV',
    });
    expect(await within(dialog).findByText('Use CSV')).toBeInTheDocument();
  });
});
