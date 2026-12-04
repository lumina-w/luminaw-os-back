import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../contexts/LanguageContext';
import type { AuthState, UserSummary } from '../types/api';
import { ProfilePage } from './ProfilePage';

const user: UserSummary = {
  id: 7,
  username: 'alex',
  email: 'alex@example.com',
  first_name: 'Alex',
  last_name: 'Rivera',
  full_name: 'Alex Rivera',
  initials: 'AR',
  role: 'development',
  photo_url: null,
  date_joined: '2026-01-10T15:00:00Z',
  last_login: null,
  account_status: 'active',
  kind: 'human',
  is_staff: false,
  is_superuser: false,
  sections: ['catalog', 'technical'],
  product_ids: [1],
  requestable_sections: [],
  permissions: {
    can_view: true,
    can_edit_crm: false,
    can_edit_catalog: false,
    can_view_integrations: false,
  },
};
const auth: AuthState = { authenticated: true, mfa_verified: true, mfa_enrolled: true, user };
const setAuthState = vi.fn();

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ auth, logout: vi.fn(), setAuthState }),
}));

type Call = { url: string; method: string; body?: BodyInit | null };

function renderProfile(answer: (call: Call) => [number, unknown] = () => [200, auth]) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const call = { url, method: (init.method ?? 'GET').toUpperCase(), body: init.body };
      if (url === '/api/v1/auth/csrf/') {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ csrfToken: 't' }),
          json: async () => ({ csrfToken: 't' }),
        };
      }
      calls.push(call);
      const [status, payload] = answer(call);
      return {
        ok: status < 400,
        status,
        text: async () => JSON.stringify(payload),
        json: async () => payload,
      };
    }),
  );
  render(
    <LanguageProvider>
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    </LanguageProvider>,
  );
  return calls;
}

describe('ProfilePage', () => {
  beforeEach(() => {
    localStorage.clear();
    setAuthState.mockReset();
  });

  it('shows the account details and leaves the role to the owner', () => {
    renderProfile();
    expect(screen.getByText('The owner assigns roles in Users and roles.')).toBeInTheDocument();
    expect(
      screen.getByText('Products and services, Links, tools and procedures'),
    ).toBeInTheDocument();
    expect(screen.getByText('Authenticator app enabled')).toBeInTheDocument();
    expect(screen.getByText('Never')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /role/i })).not.toBeInTheDocument();
  });

  it('saves the name without a code', async () => {
    const calls = renderProfile();
    const first = screen.getByRole('textbox', { name: /first name/i });
    await userEvent.clear(first);
    await userEvent.type(first, 'Sam');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Changes saved.');
    expect(calls[0]).toMatchObject({ url: '/api/v1/profile/', method: 'PATCH' });
    expect(JSON.parse(calls[0].body as string)).toEqual({ first_name: 'Sam', last_name: 'Rivera' });
    expect(setAuthState).toHaveBeenCalledWith(auth);
  });

  it('sends the authenticator code with a new email and shows a rejected code', async () => {
    const calls = renderProfile(() => [
      400,
      { token: ['That code is not valid.'], code: 'invalid_token' },
    ]);
    await userEvent.type(screen.getByRole('textbox', { name: /new email/i }), 'new@example.com');
    const codes = screen.getAllByRole('textbox', { name: /authenticator code/i });
    await userEvent.type(codes[0], '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Update email' }));
    expect(
      await screen.findByText('That code is not valid. Wait for a new code and try again.'),
    ).toBeInTheDocument();
    expect(JSON.parse(calls[0].body as string)).toEqual({
      email: 'new@example.com',
      token: '123456',
    });
    expect(setAuthState).not.toHaveBeenCalled();
  });

  it('changes the password only when both entries match', async () => {
    const calls = renderProfile();
    await userEvent.type(screen.getByLabelText(/^new password/i), 'Another-Valid-Pass-987');
    await userEvent.type(screen.getByLabelText(/confirm new password/i), 'Another-Valid-Pass-98');
    expect(screen.getByText('The passwords do not match.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/confirm new password/i), '7');
    const codes = screen.getAllByRole('textbox', { name: /authenticator code/i });
    await userEvent.type(codes[1], '654321');
    await userEvent.click(screen.getByRole('button', { name: 'Update password' }));
    await screen.findByText('Password updated.');
    expect(calls[0]).toMatchObject({ url: '/api/v1/profile/password/', method: 'POST' });
    expect(JSON.parse(calls[0].body as string)).toEqual({
      new_password: 'Another-Valid-Pass-987',
      token: '654321',
    });
  });

  it('uploads a photo as multipart form data', async () => {
    const calls = renderProfile();
    const file = new File(['img'], 'me.png', { type: 'image/png' });
    await userEvent.upload(screen.getByLabelText(/profile photo/i), file);
    await waitFor(() => expect(setAuthState).toHaveBeenCalled());
    expect(calls[0]).toMatchObject({ url: '/api/v1/profile/photo/', method: 'PUT' });
    expect(calls[0].body).toBeInstanceOf(FormData);
    expect((calls[0].body as FormData).get('photo')).toBe(file);
  });
});
