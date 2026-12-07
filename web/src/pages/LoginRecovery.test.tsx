import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { RESEND_SECONDS } from '@/components/auth/PasswordRecovery';
import { ApiError } from '@/lib/api';
import { LoginPage } from '@/pages/LoginPage';

const login = vi.hoisted(() => vi.fn());
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ login }),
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
  await userEvent.click(screen.getByRole('button', { name: 'Reset' }));
  await screen.findByRole('heading', { name: 'Reset your password' });
  return within(document.querySelector('form')!);
}

async function choose(form: ReturnType<typeof within>, field: RegExp, option: string) {
  await userEvent.click(form.getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

async function toast(text: string | RegExp) {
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
    expect(screen.getByRole('button', { name: 'Reset' })).toHaveClass('w-button--tertiary');
  });

  it('keeps the sign-in email and password in one column', () => {
    stubApi({});
    renderLogin();
    const email = screen.getByRole('textbox', { name: /^email/i });
    const password = screen.getByLabelText(/^password/i);
    for (const input of [email, password]) {
      expect(input.closest('[class*="grid-cols-2"]')).toBeNull();
    }
  });

  it('reports wrong credentials in a toast, never inside the form', async () => {
    login.mockRejectedValueOnce(new ApiError('Invalid credentials.', 400));
    renderLogin();
    await userEvent.type(screen.getByRole('textbox', { name: /^email/i }), 'dana@luminaw.co');
    await userEvent.type(screen.getByLabelText(/^password/i), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await toast('Could not sign in')).toBeInTheDocument();
    expect(screen.getByText(/does not match an active account/i).closest('form')).toBeNull();
  });
  it('opens the new password only after the authenticator code is verified', async () => {
    const calls = stubApi({
      'POST /api/v1/auth/password-reset/verify/': [200, { reset_token: 'signed' }],
      'POST /api/v1/auth/password-reset/': [200, { ok: true }],
    });
    renderLogin();
    const form = await openRecovery();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(form.getByRole('progressbar', { name: 'Step 1 of 2' })).toBeInTheDocument();
    expect(form.queryByRole('button', { name: 'Update password' })).not.toBeInTheDocument();
    await userEvent.type(form.getByRole('textbox', { name: /^email/i }), 'dana@luminaw.co');
    await choose(form, /verification/i, 'Authenticator app (OTP)');
    await userEvent.type(form.getByRole('textbox', { name: /authenticator app/i }), '123456');
    await userEvent.click(form.getByRole('button', { name: 'Verify' }));
    expect(await toast('Verified. Choose your new password.')).toBeInTheDocument();
    expect(JSON.parse(calls[0]!.body!)).toEqual({
      method: 'authenticator',
      email: 'dana@luminaw.co',
      token: '123456',
    });
    // Step one closes and step two, the new password, takes its place.
    expect(form.queryByRole('textbox', { name: /^email/i })).not.toBeInTheDocument();
    expect(form.queryByRole('button', { name: 'Verify' })).not.toBeInTheDocument();
    expect(form.getByText('New password', { selector: 'li span' }).closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(form.getByRole('progressbar', { name: 'Step 2 of 2' })).toBeInTheDocument();
    await userEvent.type(form.getByLabelText(/^new password/i), 'Another-Valid-Pass-987');
    await userEvent.type(form.getByLabelText(/confirm new password/i), 'Another-Valid-Pass-987');
    await userEvent.click(form.getByRole('button', { name: 'Update password' }));
    expect(await toast('Password updated. Sign in with the new one.')).toBeInTheDocument();
    expect(JSON.parse(calls.at(-1)!.body!)).toEqual({
      reset_token: 'signed',
      new_password: 'Another-Valid-Pass-987',
    });
    expect(await screen.findByRole('button', { name: 'Reset' })).toBeInTheDocument();
  });

  it('mails a code, verifies it and then resets the password', async () => {
    const calls = stubApi({
      'POST /api/v1/auth/password-reset/code/': [202, { ok: true }],
      'POST /api/v1/auth/password-reset/verify/': [200, { reset_token: 'signed' }],
      'POST /api/v1/auth/password-reset/': [200, { ok: true }],
    });
    renderLogin();
    const form = await openRecovery();
    await userEvent.type(form.getByRole('textbox', { name: /^email/i }), 'dana@luminaw.co');
    await choose(form, /verification/i, 'Code by email');
    expect(form.queryByRole('textbox', { name: /code from the email/i })).not.toBeInTheDocument();
    expect(form.queryByRole('button', { name: 'Verify' })).not.toBeInTheDocument();
    expect(form.getByRole('button', { name: 'Send code' })).toHaveClass('w-button--secondary');
    await userEvent.click(form.getByRole('button', { name: 'Send code' }));
    expect(await toast(/a code is on its way/i)).toBeInTheDocument();
    expect(form.getByRole('button', { name: 'Send code' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(form.getByRole('button', { name: 'Verify' })).toHaveClass('w-button--primary');
    expect(form.getByRole('button', { name: 'Resend code' })).toHaveClass('w-button--tertiary');
    await userEvent.type(form.getByRole('textbox', { name: /code from the email/i }), '654321');
    await userEvent.click(form.getByRole('button', { name: 'Verify' }));
    expect(await toast('Verified. Choose your new password.')).toBeInTheDocument();
    expect(JSON.parse(calls[1]!.body!)).toMatchObject({ method: 'email', token: '654321' });
    await userEvent.type(form.getByLabelText(/^new password/i), 'Another-Valid-Pass-987');
    await userEvent.type(form.getByLabelText(/confirm new password/i), 'Another-Valid-Pass-987');
    await userEvent.click(form.getByRole('button', { name: 'Update password' }));
    expect(await toast('Password updated. Sign in with the new one.')).toBeInTheDocument();
  });

  it('lets the person resend the mailed code only after the countdown', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const calls = stubApi({ 'POST /api/v1/auth/password-reset/code/': [202, { ok: true }] });
      renderLogin();
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      await screen.findByRole('heading', { name: 'Reset your password' });
      const form = within(document.querySelector('form')!);
      await user.type(form.getByRole('textbox', { name: /^email/i }), 'dana@luminaw.co');
      await user.click(form.getByRole('combobox', { name: /verification/i }));
      await user.click(await screen.findByRole('option', { name: 'Code by email' }));
      await user.click(form.getByRole('button', { name: 'Send code' }));
      expect(await form.findByText(/new one in 1:00/)).toBeInTheDocument();
      expect(form.getByRole('button', { name: 'Resend code' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      await act(async () => {
        vi.advanceTimersByTime(RESEND_SECONDS * 1000);
      });
      expect(form.getByText('Did not get it? Ask for a new code.')).toBeInTheDocument();
      await user.click(form.getByRole('button', { name: 'Resend code' }));
      await waitFor(() =>
        expect(calls.filter((call) => call.url.endsWith('/code/'))).toHaveLength(2),
      );
      expect(await form.findByText(/new one in 1:00/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('says the email or the code is wrong without telling which', async () => {
    stubApi({
      'POST /api/v1/auth/password-reset/verify/': [
        400,
        { detail: 'The email or the code is not valid.', code: 'invalid_recovery' },
      ],
    });
    renderLogin();
    const form = await openRecovery();
    await userEvent.type(form.getByRole('textbox', { name: /^email/i }), 'dana@luminaw.co');
    await choose(form, /verification/i, 'Authenticator app (OTP)');
    await userEvent.type(form.getByRole('textbox', { name: /authenticator app/i }), '123456');
    await userEvent.click(form.getByRole('button', { name: 'Verify' }));
    expect(await toast('The email or the code is not valid.')).toBeInTheDocument();
    expect(form.getByLabelText(/^new password/i)).toBeDisabled();
  });

  it('asks the only owner for help in a dialog over the form', async () => {
    const calls = stubApi({
      'GET /api/v1/auth/recovery/owners/': [200, [{ id: 7, name: 'Sam Ríos' }]],
      'POST /api/v1/auth/recovery/requests/': [202, { ok: true }],
    });
    renderLogin();
    const reset = await openRecovery();
    await userEvent.click(reset.getByRole('button', { name: 'Ask an owner' }));
    const box = await screen.findByRole('dialog', { name: 'Ask an owner for help' });
    expect(box).toHaveClass('w-dialog--narrow');
    const dialog = within(box);
    await waitFor(() =>
      expect(dialog.getByRole('combobox', { name: /^owner/i })).toHaveTextContent('Sam Ríos'),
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
      owner: 7,
      reason: 'email',
      name: 'Dana Dev',
      email: '',
      details: 'I do not remember which email I used.',
    });
  });
});
