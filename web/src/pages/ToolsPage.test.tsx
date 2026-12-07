import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { ToolLink } from '@/types/api';
import { ToolsPage } from '@/pages/ToolsPage';

const session = vi.hoisted(() => ({
  user: {
    role: 'owner',
    requestable_sections: [] as string[],
    permissions: { can_edit_crm: true },
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: session.user } }),
}));

const tool: ToolLink = {
  id: 3,
  name: 'Sentry',
  url: 'https://sentry.io',
  purpose: 'Errors',
  product: null,
  product_name: null,
};

type Call = { url: string; method: string; body?: string };

function renderTools(deleteStatus = 204, patchStatus = 200) {
  const calls: Call[] = [];
  const respond = (status: number, payload: unknown) => ({
    ok: status < 400,
    status,
    json: async () => payload,
    text: async () => (payload === undefined ? '' : JSON.stringify(payload)),
  });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      calls.push({ url, method, body: init.body as string | undefined });
      if (url === '/api/v1/auth/csrf/') return respond(200, { csrfToken: 'token' });
      if (url === '/api/v1/tools/') return respond(200, [tool]);
      if (url === '/api/v1/products/') return respond(200, []);
      if (method === 'PATCH')
        return patchStatus === 202
          ? respond(202, { id: 9, resource: 'tools', action: 'update', status: 'pending' })
          : respond(200, { ...tool, purpose: 'Error tracking' });
      if (method === 'DELETE')
        return deleteStatus === 204 ? respond(204, undefined) : respond(409, { code: 'protected' });
      return respond(404, {});
    }),
  );
  render(
    <ThemeProvider>
      <LanguageProvider>
        <ToolsPage />
      </LanguageProvider>
    </ThemeProvider>,
  );
  return calls;
}

describe('ToolsPage editing', () => {
  beforeEach(() => {
    session.user = { role: 'owner', requestable_sections: [], permissions: { can_edit_crm: true } };
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('edits a tool with a PATCH prefilled from the record', async () => {
    const user = userEvent.setup();
    const calls = renderTools();
    await user.click(await screen.findByRole('button', { name: 'Edit Sentry' }));
    const purpose = screen.getByDisplayValue('Errors');
    await user.clear(purpose);
    await user.type(purpose, 'Error tracking');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH');
    expect(patch?.url).toBe('/api/v1/tools/3/');
    expect(JSON.parse(patch?.body ?? '{}')).toMatchObject({ purpose: 'Error tracking' });
  });

  it('deletes a tool after confirmation', async () => {
    const user = userEvent.setup();
    const calls = renderTools();
    await user.click(await screen.findByRole('button', { name: 'Delete Sentry' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(
        calls.some((call) => call.method === 'DELETE' && call.url === '/api/v1/tools/3/'),
      ).toBe(true),
    );
  });

  it('explains a delete blocked by related records', async () => {
    const user = userEvent.setup();
    renderTools(409);
    await user.click(await screen.findByRole('button', { name: 'Delete Sentry' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(
      await screen.findByText('It cannot be deleted because other records still use it.'),
    ).toBeInTheDocument();
  });

  it('hides edit controls from collaborators who cannot request changes', async () => {
    session.user = {
      role: 'development',
      requestable_sections: [],
      permissions: { can_edit_crm: false },
    };
    renderTools();
    expect(await screen.findByText('Sentry')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Sentry' })).not.toBeInTheDocument();
  });

  it('tells a requesting collaborator that the edit waits for approval', async () => {
    session.user = {
      role: 'development',
      requestable_sections: ['technical'],
      permissions: { can_edit_crm: false },
    };
    const user = userEvent.setup();
    renderTools(204, 202);
    await user.click(await screen.findByRole('button', { name: 'Edit Sentry' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Sent for approval/)).toBeInTheDocument();
  });
});
