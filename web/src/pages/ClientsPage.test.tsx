import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { Client } from '@/types/api';
import { ClientsPage } from '@/pages/ClientsPage';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { role: 'owner', permissions: { can_edit_crm: true } } } }),
}));

const client: Client = {
  id: 5,
  name: 'Acme',
  contact_name: 'Ana',
  email: 'ana@acme.co',
  phone: '',
  notes: '',
  created_at: '2026-01-01T00:00:00Z',
  relationship_count: 0,
  relationships: [],
};

type Call = { url: string; method: string; body?: string };

function renderClients() {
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
      if (url === '/api/v1/clients/') return respond(200, [client]);
      if (method === 'PATCH') return respond(200, { ...client, contact_name: 'Bea' });
      if (method === 'DELETE') return respond(204, undefined);
      return respond(404, {});
    }),
  );
  render(
    <ThemeProvider>
      <LanguageProvider>
        <ClientsPage />
      </LanguageProvider>
    </ThemeProvider>,
  );
  return calls;
}

describe('ClientsPage editing', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('edits a client with a PATCH prefilled from the record', async () => {
    const user = userEvent.setup();
    const calls = renderClients();
    await user.click(await screen.findByRole('button', { name: 'Edit Acme' }));
    const contact = screen.getByDisplayValue('Ana');
    await user.clear(contact);
    await user.type(contact, 'Bea');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH');
    expect(patch?.url).toBe('/api/v1/clients/5/');
    expect(JSON.parse(patch?.body ?? '{}')).toMatchObject({ contact_name: 'Bea' });
  });

  it('deletes a client after confirmation', async () => {
    const user = userEvent.setup();
    const calls = renderClients();
    await user.click(await screen.findByRole('button', { name: 'Delete Acme' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(
        calls.some((call) => call.method === 'DELETE' && call.url === '/api/v1/clients/5/'),
      ).toBe(true),
    );
  });
});
