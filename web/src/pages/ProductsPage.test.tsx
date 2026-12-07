import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { Product } from '@/types/api';
import { ProductsPage } from '@/pages/ProductsPage';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { permissions: { can_edit_catalog: true } } } }),
}));

const product = {
  id: 4,
  name: 'Terra',
  slug: 'terra',
  description: 'Farm management',
  state: 'paused',
  commercial_status: 'beta',
  is_public: false,
  client_count: 0,
} as Product;

type Call = { url: string; method: string; body?: string };

function renderProducts() {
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
      if (url === '/api/v1/products/') return respond(200, [product]);
      if (method === 'PATCH') return respond(200, product);
      if (method === 'DELETE') return respond(204, undefined);
      return respond(404, {});
    }),
  );
  render(
    <ThemeProvider>
      <LanguageProvider>
        <MemoryRouter>
          <ProductsPage />
        </MemoryRouter>
      </LanguageProvider>
    </ThemeProvider>,
  );
  return calls;
}

describe('ProductsPage editing', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('edits a product with a PATCH that leaves its state alone', async () => {
    const user = userEvent.setup();
    const calls = renderProducts();
    await user.click(await screen.findByRole('button', { name: 'Edit Terra' }));
    const description = screen.getByDisplayValue('Farm management');
    await user.clear(description);
    await user.type(description, 'Farm and crop management');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH');
    expect(patch?.url).toBe('/api/v1/products/4/');
    const body = JSON.parse(patch?.body ?? '{}');
    expect(body).toMatchObject({ description: 'Farm and crop management' });
    expect(body).not.toHaveProperty('state');
  });

  it('deletes a product after confirmation', async () => {
    const user = userEvent.setup();
    const calls = renderProducts();
    await user.click(await screen.findByRole('button', { name: 'Delete Terra' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(
        calls.some((call) => call.method === 'DELETE' && call.url === '/api/v1/products/4/'),
      ).toBe(true),
    );
  });
});
