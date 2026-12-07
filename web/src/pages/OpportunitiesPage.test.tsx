import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { Opportunity, Product } from '@/types/api';
import { OpportunitiesPage } from '@/pages/OpportunitiesPage';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { role: 'owner', permissions: { can_edit_crm: true } } } }),
}));

const open: Opportunity = {
  id: 9,
  party_name: 'Globex',
  client: null,
  client_name: null,
  product: 4,
  product_name: 'Terra',
  service: null,
  service_name: null,
  interest_name: 'Terra',
  stage: 'proposal',
  is_open: true,
  amount: null,
  currency: '',
  owner: null,
  owner_name: null,
  expected_close_date: null,
  kind: 'new',
  contract: null,
  next_action: 'Call',
  follow_up_date: '2026-12-10',
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};
const won: Opportunity = { ...open, id: 10, party_name: 'Initech', stage: 'won', is_open: false };
const product = { id: 4, name: 'Terra' } as Product;

type Call = { url: string; method: string; body?: string };

function renderOpportunities() {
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
      if (url === '/api/v1/opportunities/') return respond(200, [open, won]);
      if (url === '/api/v1/products/') return respond(200, [product]);
      if (url === '/api/v1/services/') return respond(200, []);
      if (method === 'PATCH') return respond(200, open);
      if (method === 'DELETE') return respond(204, undefined);
      return respond(404, {});
    }),
  );
  render(
    <ThemeProvider>
      <LanguageProvider>
        <OpportunitiesPage />
      </LanguageProvider>
    </ThemeProvider>,
  );
  return calls;
}

describe('OpportunitiesPage editing', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('edits an open opportunity with a PATCH that keeps its stage', async () => {
    const user = userEvent.setup();
    const calls = renderOpportunities();
    await user.click(await screen.findByRole('button', { name: 'Edit Globex' }));
    const nextAction = screen.getByDisplayValue('Call');
    await user.clear(nextAction);
    await user.type(nextAction, 'Send proposal');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH');
    expect(patch?.url).toBe('/api/v1/opportunities/9/');
    const body = JSON.parse(patch?.body ?? '{}');
    expect(body).toMatchObject({ next_action: 'Send proposal', product: 4, service: null });
    expect(body).not.toHaveProperty('stage');
  });

  it('offers delete but not edit on a closed opportunity', async () => {
    const user = userEvent.setup();
    const calls = renderOpportunities();
    await user.click(await screen.findByRole('button', { name: 'Delete Initech' }));
    expect(screen.queryByRole('button', { name: 'Edit Initech' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(
        calls.some((call) => call.method === 'DELETE' && call.url === '/api/v1/opportunities/10/'),
      ).toBe(true),
    );
  });
});
