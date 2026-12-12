import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { Service } from '@/types/api';
import { ServicesPage } from '@/pages/ServicesPage';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { permissions: { can_edit_catalog: true } } } }),
}));

const service = {
  id: 7,
  name: 'Audit',
  slug: 'audit',
  description: 'Security audit',
  scope: 'Web apps',
  state: 'paused',
  is_public: false,
  is_primary: false,
} as Service;

type Call = { url: string; method: string; body?: string };

function renderServices(deleteStatus = 204) {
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
      if (url === '/api/v1/services/') return respond(200, [service]);
      if (method === 'PATCH') return respond(200, service);
      if (method === 'DELETE')
        return deleteStatus === 204 ? respond(204, undefined) : respond(409, { code: 'protected' });
      return respond(404, {});
    }),
  );
  render(
    <ThemeProvider>
      <LanguageProvider>
        <MemoryRouter>
          <ServicesPage />
        </MemoryRouter>
      </LanguageProvider>
    </ThemeProvider>,
  );
  return calls;
}

describe('ServicesPage editing', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('edits a service with a PATCH that leaves its state alone', async () => {
    const user = userEvent.setup();
    const calls = renderServices();
    await user.click(await screen.findByRole('button', { name: 'Edit Audit' }));
    const scope = screen.getByDisplayValue('Web apps');
    await user.clear(scope);
    await user.type(scope, 'Web and mobile apps');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH');
    expect(patch?.url).toBe('/api/v1/services/7/');
    const body = JSON.parse(patch?.body ?? '{}');
    expect(body).toMatchObject({ scope: 'Web and mobile apps' });
    expect(body).not.toHaveProperty('state');
  });

  it('deletes a service after confirmation', async () => {
    const user = userEvent.setup();
    const calls = renderServices();
    await user.click(await screen.findByRole('button', { name: 'Delete Audit' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(
        calls.some((call) => call.method === 'DELETE' && call.url === '/api/v1/services/7/'),
      ).toBe(true),
    );
  });

  it('explains a delete blocked by an opportunity', async () => {
    const user = userEvent.setup();
    renderServices(409);
    await user.click(await screen.findByRole('button', { name: 'Delete Audit' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(
      await screen.findByText('It cannot be deleted because other records still use it.'),
    ).toBeInTheDocument();
  });
});
