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
const collaborator: AuthState = {
  authenticated: true,
  mfa_verified: true,
  mfa_enrolled: true,
  user,
};
const owner: AuthState = { ...collaborator, user: { ...user, role: 'owner' } };
let auth: AuthState = collaborator;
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

async function openEditor(tab?: 'Security') {
  await userEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
  if (tab) await userEvent.click(screen.getByRole('tab', { name: tab }));
}

describe('ProfilePage', () => {
  beforeEach(() => {
    localStorage.clear();
    setAuthState.mockReset();
    auth = collaborator;
  });

  it('only shows the account details, with sections as a list and sign-out in the card', () => {
    renderProfile();
    expect(screen.getByText('The owner assigns roles in Users and roles.').tagName).toBe('EM');
    const sections = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(sections).toEqual(['Products and services', 'Links, tools and procedures']);
    expect(screen.getByText('Authenticator app enabled')).toBeInTheDocument();
    expect(screen.getByText('Never')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    expect(screen.queryByText('End your current session on this browser.')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /first name/i })).not.toBeInTheDocument();
  });

  it('shows a collaborator their personal data locked, without a save button', async () => {
    renderProfile();
    await openEditor();
    expect(screen.getByRole('tab', { name: 'Personal data' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Change profile photo' })).toBeInTheDocument();
    for (const name of [/first name/i, /last name/i, /^email/i, /^username/i, /^role/i]) {
      const input = screen.getByRole('textbox', { name }) as HTMLInputElement;
      const before = input.value;
      await userEvent.type(input, 'x');
      expect(input.value).toBe(before);
    }
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
  });

  it('lets the owner save name and username with one button', async () => {
    auth = owner;
    const calls = renderProfile();
    await openEditor();
    const first = screen.getByRole('textbox', { name: /first name/i });
    await userEvent.clear(first);
    await userEvent.type(first, 'Sam');
    const username = screen.getByRole('textbox', { name: /^username/i });
    await userEvent.clear(username);
    await userEvent.type(username, 'sam.r');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Changes saved.');
    expect(calls[0]).toMatchObject({ url: '/api/v1/profile/', method: 'PATCH' });
    expect(JSON.parse(calls[0].body as string)).toEqual({
      first_name: 'Sam',
      last_name: 'Rivera',
      username: 'sam.r',
    });
    expect(setAuthState).toHaveBeenCalledWith(owner);
  });

  it('asks the owner for a company email and a code when the email changes', async () => {
    auth = owner;
    const calls = renderProfile(() => [
      400,
      { token: ['That code is not valid.'], code: 'invalid_token' },
    ]);
    await openEditor();
    expect(screen.queryByRole('textbox', { name: /authenticator code/i })).not.toBeInTheDocument();
    const email = screen.getByRole('textbox', { name: /^email/i });
    await userEvent.clear(email);
    await userEvent.type(email, 'new@gmail.com');
    expect(screen.getByText('Use your @luminaw.co company email.')).toBeInTheDocument();
    await userEvent.clear(email);
    await userEvent.type(email, 'new@luminaw.co');
    await userEvent.type(screen.getByRole('textbox', { name: /authenticator code/i }), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(
      await screen.findByText('That code is not valid. Wait for a new code and try again.'),
    ).toBeInTheDocument();
    expect(JSON.parse(calls[0].body as string)).toEqual({
      first_name: 'Alex',
      last_name: 'Rivera',
      username: 'alex',
      email: 'new@luminaw.co',
      token: '123456',
    });
  });

  it('changes the password with the current one and the code in a 2x2 grid', async () => {
    const calls = renderProfile();
    await openEditor('Security');
    await userEvent.type(screen.getByLabelText(/current password/i), 'Old-Valid-Pass-123');
    await userEvent.type(screen.getByLabelText(/^new password/i), 'Another-Valid-Pass-987');
    await userEvent.type(screen.getByLabelText(/confirm new password/i), 'Another-Valid-Pass-98');
    expect(screen.getByText('The passwords do not match.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/confirm new password/i), '7');
    await userEvent.type(screen.getByRole('textbox', { name: /authenticator code/i }), '654321');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Password updated.');
    expect(calls[0]).toMatchObject({ url: '/api/v1/profile/password/', method: 'POST' });
    expect(JSON.parse(calls[0].body as string)).toEqual({
      current_password: 'Old-Valid-Pass-123',
      new_password: 'Another-Valid-Pass-987',
      token: '654321',
    });
  });

  it('replaces the authenticator app in a stacked dialog and comes back to the editor', async () => {
    const calls = renderProfile((call) =>
      call.method === 'GET'
        ? [200, { secret: 'ABCDEF', otpauth_url: 'otpauth://x', qr_svg: '<svg/>' }]
        : [200, auth],
    );
    await openEditor('Security');
    await userEvent.click(screen.getByRole('button', { name: 'Change app' }));
    expect(await screen.findByText('ABCDEF')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Security' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveClass('w-button--secondary');
    await userEvent.type(
      screen.getByRole('textbox', { name: /code from your current app/i }),
      '111111',
    );
    await userEvent.type(screen.getByRole('textbox', { name: /code from the new app/i }), '222222');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(
      await screen.findByText('Authenticator app replaced. Your previous app no longer works.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Security' })).toHaveAttribute('aria-selected', 'true');
    expect(calls.map((call) => [call.url, call.method])).toEqual([
      ['/api/v1/profile/authenticator/', 'GET'],
      ['/api/v1/profile/authenticator/', 'POST'],
    ]);
    expect(JSON.parse(calls[1].body as string)).toEqual({ token: '111111', new_token: '222222' });
  });

  it('uploads a photo from the button on the avatar', async () => {
    const calls = renderProfile();
    await openEditor();
    const file = new File(['img'], 'me.png', { type: 'image/png' });
    const input = document.querySelector('input[type="file"][name="photo"]') as HTMLInputElement;
    await userEvent.upload(input, file);
    await waitFor(() => expect(setAuthState).toHaveBeenCalled());
    expect(calls[0]).toMatchObject({ url: '/api/v1/profile/photo/', method: 'PUT' });
    expect((calls[0].body as FormData).get('photo')).toBe(file);
  });
});
