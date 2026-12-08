import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { Invitation, Person } from '@/types/api';
import { InvitationsPage } from '@/pages/InvitationsPage';
import { InvitePage } from '@/pages/InvitePage';
import { PeoplePage } from '@/pages/PeoplePage';

const setAuthState = vi.fn();
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: 'owner' } }, setAuthState }),
}));

const product = { id: 2, name: 'TerraCore' };
const invitation: Invitation = {
  id: 4,
  email: 'dana@example.com',
  role: 'development',
  products: [2],
  sections: ['catalog', 'technical'],
  can_request_changes: true,
  state: 'pending',
  expires_at: '2026-12-11T15:00:00Z',
  created_at: '2026-12-04T15:00:00Z',
  created_by_name: 'Owner',
  accepted_user: null,
};
const pendingPerson: Person = {
  id: 9,
  kind: 'human',
  email: 'ddev@luminaw.co',
  username: 'ddev',
  first_name: 'Dana',
  last_name: 'Dev',
  full_name: 'Dana Dev',
  role: 'development',
  status: 'pending',
  products: [2],
  sections: ['catalog', 'technical'],
  can_request_changes: true,
  departments: [],
  job_title: 'Backend developer',
  mfa_enrolled: true,
  last_login: null,
  date_joined: '2026-12-04T15:00:00Z',
};

type Call = { url: string; method: string; body?: string };

function stubApi(routes: Record<string, [number, unknown]>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      calls.push({ url, method, body: init.body as string | undefined });
      const [status, payload] =
        url === '/api/v1/auth/csrf/'
          ? [200, { csrfToken: 'token' }]
          : (routes[`${method} ${url}`] ?? [404, { detail: 'Not found' }]);
      return {
        ok: status < 400,
        status,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
      };
    }),
  );
  return calls;
}

function renderWithProviders(node: React.ReactNode, path = '/') {
  return render(
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/invite/:token" element={node} />
              <Route path="/mfa/setup" element={<p>MFA setup</p>} />
              <Route path="*" element={node} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>,
  );
}

describe('People and invitations', () => {
  beforeEach(() => {
    setAuthState.mockReset();
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('creates an invitation and shows its link once', async () => {
    const calls = stubApi({
      'GET /api/v1/invitations/': [200, [invitation]],
      'GET /api/v1/products/': [200, [product]],
      'POST /api/v1/invitations/': [
        201,
        {
          ...invitation,
          id: 5,
          invite_url: 'http://app.os.localhost:5173/invite/abc',
          qr_svg: '<svg/>',
        },
      ],
    });
    const user = userEvent.setup();
    renderWithProviders(<InvitationsPage />);
    expect(await screen.findByText('dana@example.com')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Invite' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox', { name: /Email/ }), 'sam@example.com');
    await user.click(within(dialog).getByRole('checkbox', { name: 'TerraCore' }));
    await user.click(within(dialog).getByRole('button', { name: 'Invite' }));
    expect(await screen.findByText('http://app.os.localhost:5173/invite/abc')).toBeInTheDocument();
    const post = calls.find(
      (call) => call.method === 'POST' && call.url === '/api/v1/invitations/',
    );
    expect(JSON.parse(post?.body ?? '{}')).toMatchObject({
      email: 'sam@example.com',
      role: 'development',
      products: [2],
      sections: ['catalog', 'technical'],
      expires_in_days: 7,
    });
  });

  it('lets the owner approve a pending account', async () => {
    const calls = stubApi({
      'GET /api/v1/people/': [200, [pendingPerson]],
      'GET /api/v1/products/': [200, [product]],
      'POST /api/v1/people/9/approve/': [200, { ...pendingPerson, status: 'active' }],
    });
    const user = userEvent.setup();
    renderWithProviders(<PeoplePage />);
    expect(await screen.findByText('Pending approval')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve Dana Dev' }));
    await waitFor(() =>
      expect(calls.some((call) => call.url === '/api/v1/people/9/approve/')).toBe(true),
    );
  });

  it('lets the owner rename a collaborator while username and email stay derived', async () => {
    const calls = stubApi({
      'GET /api/v1/people/': [200, [pendingPerson]],
      'GET /api/v1/products/': [200, [product]],
      'PATCH /api/v1/people/9/': [200, pendingPerson],
      'GET /api/v1/work/catalog/': [
        200,
        { departments: [{ value: 'engineering', label: 'Engineering' }] },
      ],
    });
    const user = userEvent.setup();
    renderWithProviders(<PeoplePage />);
    await user.click(await screen.findByRole('button', { name: 'Edit Dana Dev' }));
    const username = screen.getByRole('textbox', { name: /^username/i });
    expect(username).toHaveValue('ddev');
    await user.type(username, 'x');
    expect(username).toHaveValue('ddev');
    expect(screen.getByRole('textbox', { name: /^email/i })).toHaveValue('ddev@luminaw.co');
    const fullName = screen.getByRole('textbox', { name: /full name/i });
    expect(fullName).toHaveValue('Dana Dev');
    await user.clear(fullName);
    await user.type(fullName, 'Dana Ramírez Gómez 2');
    await user.click(screen.getByRole('checkbox', { name: /engineering|ingeniería/i }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH')!;
    expect(JSON.parse(patch.body!)).toMatchObject({
      full_name: 'Dana Ramírez Gómez',
      departments: ['engineering'],
    });
  });

  it('accepts an invitation and continues to two-step setup', async () => {
    const auth = { authenticated: true, mfa_verified: false, mfa_enrolled: false, user: null };
    const calls = stubApi({
      'GET /api/v1/auth/invitations/abc/': [
        200,
        { email: 'dana@example.com', role: 'development', expires_at: '2026-12-11T15:00:00Z' },
      ],
      'POST /api/v1/auth/invitations/abc/': [201, auth],
    });
    const user = userEvent.setup();
    renderWithProviders(<InvitePage />, '/invite/abc');
    expect(await screen.findByText(/dana@example.com/)).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: /First name/ }), 'Dana');
    await user.type(screen.getByRole('textbox', { name: /Last name/ }), 'Dev');
    await user.type(screen.getByLabelText(/Password/), 'Correct-Horse-Battery');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('MFA setup')).toBeInTheDocument();
    expect(setAuthState).toHaveBeenCalledWith(auth);
    const post = calls.find((call) => call.method === 'POST');
    expect(JSON.parse(post?.body ?? '{}')).toEqual({
      first_name: 'Dana',
      last_name: 'Dev',
      password: 'Correct-Horse-Battery',
    });
  });

  it('explains an invalid invitation link', async () => {
    stubApi({});
    renderWithProviders(<InvitePage />, '/invite/used');
    expect((await screen.findAllByText('Invitation not valid')).length).toBeGreaterThan(0);
    expect(screen.getByText('Ask the owner for a new invitation.')).toBeInTheDocument();
  });
});
