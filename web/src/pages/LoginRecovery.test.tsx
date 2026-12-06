import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../contexts/LanguageContext';
import { ThemeProvider } from '../contexts/ThemeContext';
import { ToastProvider } from '../contexts/ToastContext';
import { LoginPage } from './LoginPage';

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ login: vi.fn() }),
}));

type Call = { url: string; method: string; body?: string };

function stubApi(routes: Record<string, [number, unknown]>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      if (url !== '/api/v1/auth/csrf/') calls.push({ url, method, body: init.body as string });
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

function renderLogin() {
  return render(
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <MemoryRouter>
            <LoginPage />
          </MemoryRouter>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>,
  );
}

async function openRecovery() {
  await userEvent.click(screen.getByRole('button', { name: 'Reset it' }));
  const dialog = await screen.findByRole('dialog', { name: 'Reset your password' });
  expect(dialog).toHaveClass('w-dialog--narrow');
  return within(dialog);
}

async function toast(text: string) {
  // The region follows the top dialog, so a dialog that closes may leave an empty one behind.
  return screen.findByText(text);
}

describe('Password recovery from the sign-in page', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('offers recovery under the sign-in button', () => {
    stubApi({});
    renderLogin();
    expect(screen.getByText('Forgot your password?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset it' })).toHaveClass('w-button--tertiary');
  });

  it('resets the password with the email, a code and the new password', async () => {
    const calls = stubApi({ 'POST /api/v1/auth/password-reset/': [200, { ok: true }] });
    renderLogin();
    const dialog = await openRecovery();
    const save = dialog.getByRole('button', { name: 'Update password' });
    await userEvent.type(dialog.getByRole('textbox', { name: /email/i }), 'dana@luminaw.co');
    await userEvent.type(dialog.getByLabelText(/^new password/i), 'Another-Valid-Pass-987');
    await userEvent.type(dialog.getByLabelText(/confirm new password/i), 'Another-Valid-Pass-987');
    expect(save).toHaveAttribute('aria-disabled', 'true');
    await userEvent.type(dialog.getByRole('textbox', { name: /authenticator code/i }), '123456');
    await userEvent.click(dialog.getByRole('button', { name: 'Update password' }));
    expect(await toast('Password updated. Sign in with the new one.')).toBeInTheDocument();
    expect(JSON.parse(calls[0]!.body!)).toEqual({
      email: 'dana@luminaw.co',
      token: '123456',
      new_password: 'Another-Valid-Pass-987',
    });
  });

  it('says the email or the code is wrong without telling which', async () => {
    stubApi({
      'POST /api/v1/auth/password-reset/': [
        400,
        { detail: 'The email or the code is not valid.', code: 'invalid_recovery' },
      ],
    });
    renderLogin();
    const dialog = await openRecovery();
    await userEvent.type(dialog.getByRole('textbox', { name: /email/i }), 'dana@luminaw.co');
    await userEvent.type(dialog.getByRole('textbox', { name: /authenticator code/i }), '123456');
    await userEvent.type(dialog.getByLabelText(/^new password/i), 'Another-Valid-Pass-987');
    await userEvent.type(dialog.getByLabelText(/confirm new password/i), 'Another-Valid-Pass-987');
    await userEvent.click(dialog.getByRole('button', { name: 'Update password' }));
    expect(await toast('The email or the code is not valid.')).toBeInTheDocument();
  });

  it('asks the only administrator for help, chosen by default', async () => {
    const calls = stubApi({
      'GET /api/v1/auth/recovery/admins/': [200, [{ id: 7, name: 'Sam Ríos' }]],
      'POST /api/v1/auth/recovery/requests/': [202, { ok: true }],
    });
    renderLogin();
    const reset = await openRecovery();
    await userEvent.click(reset.getByRole('button', { name: /ask an administrator/i }));
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Ask an administrator for help' }),
    );
    await waitFor(() =>
      expect(dialog.getByRole('combobox', { name: /administrator/i })).toHaveTextContent(
        'Sam Ríos',
      ),
    );
    await userEvent.click(dialog.getByRole('combobox', { name: /what happened/i }));
    await userEvent.click(await screen.findByRole('option', { name: 'I forgot my email' }));
    expect(
      dialog.queryByRole('textbox', { name: /email of your account/i }),
    ).not.toBeInTheDocument();
    await userEvent.type(dialog.getByRole('textbox', { name: /full name/i }), 'Dana Dev');
    await userEvent.type(
      dialog.getByRole('textbox', { name: /what you need/i }),
      'I do not remember which email I used.',
    );
    await userEvent.click(dialog.getByRole('button', { name: 'Send request' }));
    expect(await toast('Request sent to Sam Ríos.')).toBeInTheDocument();
    const post = calls.find((call) => call.method === 'POST')!;
    expect(JSON.parse(post.body!)).toEqual({
      admin: 7,
      reason: 'email',
      name: 'Dana Dev',
      email: '',
      details: 'I do not remember which email I used.',
    });
  });
});
