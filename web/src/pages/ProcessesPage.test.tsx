import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { ProcessGuide } from '@/types/api';
import { ProcessesPage } from '@/pages/ProcessesPage';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { role: 'owner', permissions: { can_edit_crm: true } } } }),
}));

const guide: ProcessGuide = {
  id: 2,
  title: 'Onboarding',
  when_to_use: 'New client',
  related_links: '',
  steps: [
    { id: 1, position: 1, content: 'Send welcome', requires_confirmation: false },
    { id: 2, position: 2, content: 'Create account', requires_confirmation: true },
  ],
};

type Call = { url: string; method: string; body?: string };

function renderProcesses() {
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
      if (url === '/api/v1/processes/') return respond(200, [guide]);
      if (method === 'PATCH') return respond(200, guide);
      if (method === 'DELETE') return respond(204, undefined);
      return respond(404, {});
    }),
  );
  render(
    <ThemeProvider>
      <LanguageProvider>
        <ProcessesPage />
      </LanguageProvider>
    </ThemeProvider>,
  );
  return calls;
}

describe('ProcessesPage editing', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('edits a guide with a PATCH that keeps its steps', async () => {
    const user = userEvent.setup();
    const calls = renderProcesses();
    await user.click(await screen.findByRole('button', { name: 'Edit Onboarding' }));
    const title = screen.getByDisplayValue('Onboarding');
    await user.clear(title);
    await user.type(title, 'Client onboarding');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH');
    expect(patch?.url).toBe('/api/v1/processes/2/');
    expect(JSON.parse(patch?.body ?? '{}')).toMatchObject({
      title: 'Client onboarding',
      steps: [
        { position: 1, content: 'Send welcome', requires_confirmation: false },
        { position: 2, content: 'Create account', requires_confirmation: true },
      ],
    });
  });

  it('deletes a guide after confirmation', async () => {
    const user = userEvent.setup();
    const calls = renderProcesses();
    await user.click(await screen.findByRole('button', { name: 'Delete Onboarding' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(
        calls.some((call) => call.method === 'DELETE' && call.url === '/api/v1/processes/2/'),
      ).toBe(true),
    );
  });
});
