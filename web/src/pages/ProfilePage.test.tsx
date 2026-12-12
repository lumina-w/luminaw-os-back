import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ToastProvider } from '@/contexts/ToastContext';
import type { AuthState, ProfileDetails, ProfileSession, UserSummary } from '@/types/api';
import { ProfilePage } from '@/pages/ProfilePage';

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
  timezone: 'America/Bogota',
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
const owner: AuthState = {
  ...collaborator,
  user: { ...user, role: 'owner', email: 'alex@luminaw.co' },
};
let auth: AuthState = collaborator;
const details: ProfileDetails = {
  job_title: 'Frontend developer',
  id_document_type: 'cc',
  id_document: '1020304050',
  phone: '+57 300 123 4567',
  birth_date: '1990-05-17',
  departments: [{ key: 'engineering', label: 'Engineering' }],
  all_products: false,
  products: [{ id: 1, name: 'TerraCore' }],
  sections: ['catalog', 'technical'],
  requestable_sections: [],
  can_request_changes: false,
  account_status: 'active',
  date_joined: '2026-01-10T15:00:00Z',
  last_login: null,
  invited_by: 'Ana Owner',
  invited_at: '2026-01-09T15:00:00Z',
  approved_at: '2026-01-10T16:00:00Z',
  mfa_since: '2026-01-10T15:30:00Z',
  password_changed_at: null,
  language: '',
  timezone: 'America/Bogota',
};
let sessions: ProfileSession[] = [];
/** Profile reads every test makes on the way; kept out of `calls`. */
let activityCount = 1;
const activityPages: string[] = [];
const READS: Record<string, (url: string) => unknown> = {
  '/api/v1/profile/details/': () => details,
  '/api/v1/profile/activity/': (url) => {
    const page = new URL(url, 'http://os.test').searchParams.get('page') ?? '1';
    activityPages.push(page);
    return {
      count: activityCount,
      page: Number(page),
      page_size: 20,
      results: [
        {
          kind: 'sign_in',
          action: 'login',
          object_type: '',
          object_label: '',
          note: '',
          at: `2026-02-0${page}T10:00:00Z`,
        },
      ],
    };
  },
  '/api/v1/profile/sessions/': () => sessions,
};
const setAuthState = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({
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
      const read = call.method === 'GET' ? READS[url.split('?')[0]] : undefined;
      if (read) {
        const payload = read(url);
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify(payload),
          json: async () => payload,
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
      <ToastProvider>
        <MemoryRouter>
          <ProfilePage />
        </MemoryRouter>
      </ToastProvider>
    </LanguageProvider>,
  );
  return calls;
}

type EditorTab = 'Account' | 'Preferences' | 'Security' | 'Sessions';

async function openEditor(tab?: EditorTab) {
  await userEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Edit profile' }));
  if (tab) await userEvent.click(dialog.getByRole('tab', { name: tab }));
  return dialog;
}

/** Toasts are the only place outcomes appear. */
async function openEditorTab(tab: EditorTab) {
  const dialog = within(screen.getByRole('dialog', { name: 'Edit profile' }));
  await userEvent.click(dialog.getByRole('tab', { name: tab }));
  return dialog;
}

async function toast(text: string) {
  const region = await screen.findByRole('region', { name: 'Notifications' });
  return within(region).findByText(text);
}

describe('ProfilePage', () => {
  beforeEach(() => {
    localStorage.clear();
    setAuthState.mockReset();
    auth = collaborator;
    sessions = [];
    activityCount = 1;
    activityPages.length = 0;
    details.all_products = false;
    details.products = [{ id: 1, name: 'TerraCore' }];
  });

  it('splits the summary into profile, account and activity tabs with one sign-out', async () => {
    renderProfile();
    expect(await screen.findByText('Ana Owner')).toBeInTheDocument();
    expect(screen.getByText('Personal data')).toBeInTheDocument();
    expect(screen.getByText('The owner assigns roles in Users and roles.').tagName).toBe('EM');
    const items = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(items).toEqual(
      expect.arrayContaining(['TerraCore', 'Products and services', 'Links, tools and procedures']),
    );
    expect(screen.getAllByText('Frontend developer').length).toBeGreaterThan(0);
    expect(screen.getByText('Engineering')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Account' }));
    expect(screen.getByText('Authenticator app enabled')).toBeInTheDocument();
    expect(screen.getByText('Never')).toBeInTheDocument();
    expect(screen.getByText('America/Bogota')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Activity' }));
    expect(screen.getByText('Signed in', { exact: false })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Sign out' })).toHaveLength(1);
    expect(screen.queryByRole('textbox', { name: /first name/i })).not.toBeInTheDocument();
  });

  it('shows a collaborator their company data locked and saves only preferences', async () => {
    const calls = renderProfile();
    let dialog = await openEditor();
    expect(dialog.getByRole('tab', { name: 'Personal data' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(dialog.getByRole('button', { name: 'Change profile photo' })).toBeInTheDocument();
    expect(dialog.getByText('Allowed formats: PNG, JPG, WebP')).toBeInTheDocument();
    expect(dialog.getAllByText('Frontend developer').length).toBeGreaterThan(0);
    for (const name of [/full name/i, /^id document/i]) {
      const input = dialog.getByRole('textbox', { name }) as HTMLInputElement;
      const before = input.value;
      await userEvent.type(input, 'x');
      expect(input.value).toBe(before);
    }
    dialog = await openEditorTab('Account');
    for (const name of [/^email/i, /^username/i, /^role/i, /job title/i]) {
      expect(dialog.getByRole('textbox', { name })).toBeDisabled();
    }
    dialog = await openEditorTab('Preferences');
    await userEvent.click(dialog.getByRole('combobox', { name: /language/i }));
    await userEvent.click(await screen.findByRole('option', { name: 'Spanish' }));
    await userEvent.click(dialog.getByRole('button', { name: /save changes|guardar cambios/i }));
    await waitFor(() => expect(setAuthState).toHaveBeenCalled());
    expect(calls[0]).toMatchObject({ url: '/api/v1/profile/', method: 'PATCH' });
    expect(JSON.parse(calls[0].body as string)).toEqual({
      language: 'es',
      timezone: 'America/Bogota',
    });
  });

  it('lists active sessions and ends another one with a tertiary button', async () => {
    sessions = [
      {
        id: 1,
        user_agent: 'Firefox',
        created_at: '2026-02-01T10:00:00Z',
        expires_at: '2026-02-01T18:00:00Z',
        current: true,
      },
      {
        id: 2,
        user_agent: 'Phone',
        created_at: '2026-02-02T10:00:00Z',
        expires_at: '2026-02-02T18:00:00Z',
        current: false,
      },
    ];
    const calls = renderProfile(() => [204, null]);
    await openEditor('Sessions');
    expect(await screen.findByText('Phone')).toBeInTheDocument();
    expect(screen.getByText('This session')).toBeInTheDocument();
    const end = screen.getByRole('button', { name: 'End on that device' });
    expect(end).toHaveClass('w-button--tertiary');
    await userEvent.click(end);
    await waitFor(() =>
      expect(calls).toContainEqual(
        expect.objectContaining({ url: '/api/v1/profile/sessions/2/', method: 'DELETE' }),
      ),
    );
    expect(await toast('Session ended.')).toBeInTheDocument();
  });

  it('saves every tab with the one button of the dialog', async () => {
    auth = owner;
    const calls = renderProfile();
    let dialog = await openEditor();
    const fullName = dialog.getByRole('textbox', { name: /full name/i });
    await userEvent.clear(fullName);
    await userEvent.type(fullName, 'Sam1 Ríos Peña<');
    expect(fullName).toHaveValue('Sam Ríos Peña');
    const document = dialog.getByRole('textbox', { name: /^id document/i });
    await userEvent.clear(document);
    await userEvent.type(document, '10.20-30a');
    expect(document).toHaveValue('102030');
    dialog = await openEditorTab('Preferences');
    await userEvent.click(dialog.getByRole('combobox', { name: /language/i }));
    await userEvent.click(await screen.findByRole('option', { name: 'English' }));
    expect(screen.getAllByRole('button', { name: 'Save changes' })).toHaveLength(1);
    await userEvent.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await toast('Changes saved.')).toBeInTheDocument();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ url: '/api/v1/profile/', method: 'PATCH' });
    expect(JSON.parse(calls[0].body as string)).toEqual({
      language: 'en',
      timezone: 'America/Bogota',
      full_name: 'Sam Ríos Peña',
      job_title: 'Frontend developer',
      id_document_type: 'cc',
      id_document: '102030',
      phone: '+57 300 123 4567',
      birth_date: '1990-05-17',
      email: owner.user!.email,
    });
    expect(setAuthState).toHaveBeenCalledWith(owner);
  });

  it('derives the username from the email and reports a failed change in a toast', async () => {
    auth = owner;
    const calls = renderProfile(() => [
      400,
      { token: ['That code is not valid.'], code: 'invalid_token' },
    ]);
    const dialog = await openEditor('Account');
    expect(dialog.queryByRole('textbox', { name: /authenticator code/i })).not.toBeInTheDocument();
    const email = dialog.getByRole('textbox', { name: /^email/i });
    await userEvent.clear(email);
    await userEvent.type(email, 'sam.rivera@gmail.com');
    expect(dialog.getByRole('textbox', { name: /^username/i })).toHaveValue('sam.rivera');
    expect(dialog.getByRole('textbox', { name: /^username/i })).toBeDisabled();
    await userEvent.type(dialog.getByRole('textbox', { name: /authenticator code/i }), '123456');
    await userEvent.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await toast('Use your @luminaw.co company email.')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
    await userEvent.clear(email);
    await userEvent.type(email, 'sam.rivera@luminaw.co');
    await userEvent.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await toast('That code is not valid.')).toBeInTheDocument();
    expect(JSON.parse(calls[0].body as string)).toMatchObject({
      email: 'sam.rivera@luminaw.co',
      token: '123456',
    });
  });

  it('changes the password after the profile, with the same save button', async () => {
    const calls = renderProfile();
    const dialog = await openEditor('Security');
    await userEvent.type(dialog.getByLabelText(/current password/i), 'Old-Valid-Pass-123');
    await userEvent.type(dialog.getByLabelText(/^new password/i), 'Another-Valid-Pass-987');
    await userEvent.type(dialog.getByLabelText(/confirm new password/i), 'Another-Valid-Pass-98');
    await userEvent.type(dialog.getByRole('textbox', { name: /authenticator code/i }), '654321');
    await userEvent.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await toast('The passwords do not match.')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
    await userEvent.type(dialog.getByLabelText(/confirm new password/i), '7');
    await userEvent.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await toast('Password updated.')).toBeInTheDocument();
    expect(calls.map((call) => [call.url, call.method])).toEqual([
      ['/api/v1/profile/', 'PATCH'],
      ['/api/v1/profile/password/', 'POST'],
    ]);
    expect(JSON.parse(calls[1].body as string)).toEqual({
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
      await toast('Authenticator app replaced. Your previous app no longer works.'),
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
    expect(await toast('Photo updated.')).toBeInTheDocument();
  });

  it('refuses a file that is not an image with a danger toast and uploads nothing', async () => {
    const calls = renderProfile();
    await openEditor();
    const input = document.querySelector('input[type="file"][name="photo"]') as HTMLInputElement;
    const script = new File(['<?php'], 'shell.php', { type: 'application/x-php' });
    await userEvent.upload(input, script, { applyAccept: false });
    expect(await toast('File type not allowed')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('shows ID document, date of birth and the age it gives', async () => {
    vi.useFakeTimers({ now: new Date('2026-05-16T12:00:00Z'), shouldAdvanceTime: true });
    renderProfile();
    expect(await screen.findByText('Citizenship card 1020304050')).toBeInTheDocument();
    expect(screen.getByText('May 17, 1990')).toBeInTheDocument();
    expect(screen.getByText('35 years')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('lists at most four products and counts the rest', async () => {
    details.all_products = true;
    details.products = ['A', 'B', 'C', 'D', 'E', 'F'].map((name, id) => ({ id, name }));
    renderProfile();
    expect(await screen.findByText('D')).toBeInTheDocument();
    expect(screen.queryByText('E')).not.toBeInTheDocument();
    expect(screen.getByText('and 2 more')).toBeInTheDocument();
  });

  it('pages through the whole activity inside its card', async () => {
    activityCount = 45;
    renderProfile();
    await userEvent.click(await screen.findByRole('tab', { name: 'Activity' }));
    expect(await screen.findByRole('img', { name: 'Sign-in' })).toBeInTheDocument();
    const pages = await screen.findByRole('navigation', { name: 'Activity pages' });
    expect(pages).toHaveClass('justify-self-center');
    await userEvent.click(within(pages).getByRole('button', { name: 'Page 3' }));
    await waitFor(() => expect(activityPages).toContain('3'));
  });

  it('orders the organization data as role, username, job title, departments, email, phone, sections and products', async () => {
    renderProfile();
    await screen.findByText('+57 300 123 4567');
    const labels = Array.from(document.querySelectorAll('dt'), (node) => node.textContent);
    const order = [
      'Role',
      'Username',
      'Job title',
      'Departments',
      'Email',
      'Phone number',
      'Sections',
      'Products',
    ];
    const found = order.map((label) => labels.findIndex((text) => text?.startsWith(label)));
    expect(found.every((index) => index >= 0)).toBe(true);
    expect([...found].sort((a, b) => a - b)).toEqual(found);
  });

  it('shows the owner an active account status, not their role', async () => {
    auth = { ...owner, user: { ...owner.user!, account_status: 'owner' } };
    renderProfile();
    await userEvent.click(await screen.findByRole('tab', { name: 'Account' }));
    expect(screen.getByText('Active')).toBeInTheDocument();
  });
});
