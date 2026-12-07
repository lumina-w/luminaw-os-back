import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { Approval } from '@/types/api';
import { ApprovalsPage, type ApprovalsView } from '@/pages/ApprovalsPage';

const session = vi.hoisted(() => ({ user: { id: 1, role: 'owner' } }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: session.user } }),
}));

const pending: Approval = {
  id: 7,
  resource: 'tools',
  action: 'update',
  object_id: 3,
  object_label: 'Sentry',
  product: 2,
  product_name: 'TerraCore',
  payload: { name: 'Sentry', purpose: 'Error tracking' },
  before: { id: 3, name: 'Sentry', purpose: 'Errors' },
  requested_by: 5,
  requested_by_name: 'Dana Dev',
  status: 'pending',
  decided_by: null,
  decided_by_name: null,
  decided_at: null,
  decision_note: '',
  applied_object_id: null,
  created_at: '2026-12-04T15:00:00Z',
};

type Call = { url: string; method: string; body?: string };

function renderApprovals(view: ApprovalsView, approvals: Approval[] = [pending]) {
  const calls: Call[] = [];
  const respond = (status: number, payload: unknown) => ({
    ok: status < 400,
    status,
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      calls.push({ url, method, body: init.body as string | undefined });
      if (url === '/api/v1/auth/csrf/') return respond(200, { csrfToken: 'token' });
      if (method === 'POST') return respond(200, { ...pending, status: 'approved' });
      return respond(200, approvals);
    }),
  );
  render(
    <ThemeProvider>
      <LanguageProvider>
        <ApprovalsPage view={view} />
      </LanguageProvider>
    </ThemeProvider>,
  );
  return calls;
}

describe('ApprovalsPage', () => {
  beforeEach(() => {
    session.user = { id: 1, role: 'owner' };
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('shows the requested change against the record as it was', async () => {
    const calls = renderApprovals('pending');
    expect(await screen.findByRole('heading', { name: 'Update: Tool' })).toBeInTheDocument();
    expect(screen.getByText('Errors → Error tracking')).toBeInTheDocument();
    expect(screen.queryByText('name')).not.toBeInTheDocument();
    expect(screen.getByText(/Requested by Dana Dev/)).toBeInTheDocument();
    expect(calls[0].url).toBe('/api/v1/approvals/?status=pending');
  });

  it('lets the owner approve with a comment', async () => {
    const user = userEvent.setup();
    const calls = renderApprovals('pending');
    await user.click(await screen.findByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'Looks right');
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.url).toBe('/api/v1/approvals/7/approve/');
    expect(JSON.parse(post?.body ?? '{}')).toEqual({ note: 'Looks right' });
  });

  it('shows collaborators their own requests without decision buttons', async () => {
    session.user = { id: 5, role: 'development' };
    renderApprovals('mine', [pending, { ...pending, id: 8, requested_by: 6 }]);
    expect(await screen.findAllByRole('heading', { name: 'Update: Tool' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });
});
