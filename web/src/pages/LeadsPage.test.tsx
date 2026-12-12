import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { LeadsPage } from '@/pages/LeadsPage';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { role: 'owner' } } }),
}));

beforeEach(() => {
  window.localStorage.clear();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockReturnValue({ matches: false }),
  });
});

it('qualifies a lead through the authenticated API', async () => {
  const calls: { url: string; method: string; body?: string }[] = [];
  const lead = {
    id: 1,
    name: 'Example',
    email: 'person@example.test',
    phone: '',
    company: '',
    region: 'Antioquia',
    operation_type: 'mixed',
    site_count: 2,
    person_count: 4,
    records_system: 'Paper',
    plan_interest: 'Tools',
    message: '',
    interest: '',
    declared_stage: '',
    stage: 'new',
    source: '/',
    locale: 'es',
    consent_at: '2026-01-01T00:00:00Z',
    consent_version: 'v1',
    form_type: 'waitlist',
  };
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET';
      calls.push({ url, method, body: init.body as string | undefined });
      const payload = url.includes('/auth/csrf/')
        ? { csrfToken: 'token' }
        : url === '/api/v1/clients/'
          ? []
          : url === '/api/v1/leads/'
            ? [lead]
            : {};
      return {
        ok: true,
        status: 200,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
      };
    }),
  );
  render(
    <ThemeProvider>
      <LanguageProvider>
        <LeadsPage />
      </LanguageProvider>
    </ThemeProvider>,
  );
  expect(await screen.findByText('Department: Antioquia')).toBeInTheDocument();
  expect(screen.getByText('Operation type: Mixed')).toBeInTheDocument();
  await userEvent.setup().click(await screen.findByRole('button', { name: 'Qualify' }));
  await waitFor(() =>
    expect(
      calls.some(
        (call) =>
          call.url === '/api/v1/leads/1/qualify/' &&
          call.method === 'POST' &&
          JSON.parse(call.body ?? '{}').stage === 'qualified',
      ),
    ).toBe(true),
  );
});
