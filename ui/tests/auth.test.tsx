import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AuthPanel,
  CodeVerification,
  PasswordRecovery,
  SignInForm,
  SignUpForm,
  TwoFactorSetup,
} from '@/.';
import { authCopy, exampleQrCode, exampleSecret } from '@/components/auth-example';
import { isEmail } from '@/lib/auth';

const copy = authCopy.en;

afterEach(() => {
  vi.useRealTimers();
});

describe('isEmail', () => {
  it('accepts one @ and a dotted domain, trimmed', () => {
    expect(isEmail(' ana@example.com ')).toBe(true);
    expect(isEmail('ana.r@mail.example.co')).toBe(true);
  });

  it('rejects missing parts, extra @ and whitespace', () => {
    for (const value of [
      '',
      'ana',
      'ana@',
      '@example.com',
      'ana@example',
      'ana@.com',
      'ana@example.',
      'a@b@c.com',
      'an a@example.com',
    ]) {
      expect(isEmail(value)).toBe(false);
    }
  });

  it('answers a long crafted input at once', () => {
    const crafted = `!@!.${'!.'.repeat(50_000)}`;
    const start = performance.now();
    isEmail(`${crafted} @`);
    expect(performance.now() - start).toBeLessThan(50);
  });
});

describe('AuthPanel', () => {
  it('renders the title as the page heading with its description', () => {
    render(
      <AuthPanel title="Sign in" description="Use your account.">
        <p>body</p>
      </AuthPanel>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText('Use your account.')).toBeInTheDocument();
  });
});

const submitLocked = (name: string) =>
  expect(screen.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true');

describe('SignInForm', () => {
  it('keeps sign in locked until both fields are filled, then checks the email', async () => {
    const onSubmit = vi.fn();
    render(<SignInForm labels={copy.signIn} onSubmit={onSubmit} />);
    submitLocked('Sign in');
    await userEvent.type(screen.getByLabelText(/^Email/), 'not-an-email');
    submitLocked('Sign in');
    await userEvent.type(screen.getByLabelText(/^Password/), 'secret-value');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Write a valid email.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits and lists tertiary, secondary and primary, so the primary sits rightmost', async () => {
    const onSubmit = vi.fn();
    const onForgotPassword = vi.fn();
    const onCreateAccount = vi.fn();
    render(
      <SignInForm
        labels={copy.signIn}
        onSubmit={onSubmit}
        onForgotPassword={onForgotPassword}
        onCreateAccount={onCreateAccount}
      />,
    );
    const order = screen.getAllByRole('button').map((button) => button.className);
    expect(order.filter((name) => name.includes('w-button--'))).toEqual([
      expect.stringContaining('w-button--tertiary'),
      expect.stringContaining('w-button--secondary'),
      expect.stringContaining('w-button--primary'),
    ]);
    await userEvent.type(screen.getByLabelText(/^Email/), ' ana@example.com ');
    await userEvent.type(screen.getByLabelText(/^Password/), 'secret-value');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(onSubmit).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'secret-value' });
    await userEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    await userEvent.click(screen.getByRole('button', { name: 'Forgot your password?' }));
    expect(onCreateAccount).toHaveBeenCalledOnce();
    expect(onForgotPassword).toHaveBeenCalledOnce();
  });
});

describe('SocialSignIn', () => {
  it('shows only the chosen providers and reports which one was pressed', async () => {
    const onProvider = vi.fn();
    render(
      <SignInForm
        labels={copy.signIn}
        providers={['google', 'linkedin']}
        socialLabels={copy.social}
        onProvider={onProvider}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Continue with GitHub' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Continue with LinkedIn' }));
    expect(onProvider).toHaveBeenCalledWith('linkedin');
    expect(screen.getByText('or with your email')).toBeInTheDocument();
  });

  it('locks the providers while the form is busy', async () => {
    const onProvider = vi.fn();
    render(
      <SignUpForm
        labels={copy.signUp}
        providers={['google', 'github', 'linkedin']}
        socialLabels={copy.social}
        onProvider={onProvider}
        onSubmit={vi.fn()}
        pending
      />,
    );
    const google = screen.getByRole('button', { name: 'Continue with Google' });
    expect(google).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(google);
    expect(onProvider).not.toHaveBeenCalled();
  });

  it('renders nothing without providers', () => {
    render(
      <SignInForm
        labels={copy.signIn}
        socialLabels={copy.social}
        onProvider={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.queryByText('or with your email')).toBeNull();
  });
});

describe('SignUpForm', () => {
  it('unlocks with every field and the consent, then checks length and match', async () => {
    const onSubmit = vi.fn();
    render(<SignUpForm labels={copy.signUp} terms={copy.terms} onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText(/^Full name/), 'Ana Restrepo');
    await userEvent.type(screen.getByLabelText(/^Email/), 'ana@example.com');
    await userEvent.type(screen.getByLabelText(/^Password/), 'short');
    await userEvent.type(screen.getByLabelText(/^Repeat the password/), 'other');
    submitLocked('Create account');
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByText('Use at least 12 characters.')).toBeInTheDocument();
    expect(screen.getByText('The passwords do not match.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.clear(screen.getByLabelText(/^Password/));
    await userEvent.type(screen.getByLabelText(/^Password/), 'a-long-password');
    await userEvent.clear(screen.getByLabelText(/^Repeat the password/));
    await userEvent.type(screen.getByLabelText(/^Repeat the password/), 'a-long-password');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Ana Restrepo',
      email: 'ana@example.com',
      password: 'a-long-password',
    });
  });
});

describe('CodeVerification', () => {
  it('keeps only digits and unlocks with six of them', async () => {
    const onSubmit = vi.fn();
    render(<CodeVerification labels={copy.twoFactor} onSubmit={onSubmit} />);
    const input = screen.getByLabelText(/^Code from your authenticator app/);
    await userEvent.type(input, '12a3');
    expect(input).toHaveValue('123');
    submitLocked('Verify');
    await userEvent.type(input, '4567');
    expect(input).toHaveValue('123456');
    await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(onSubmit).toHaveBeenCalledWith('123456');
  });

  it('counts down before the code can be sent again', () => {
    vi.useFakeTimers();
    const now = Date.now();
    const onResend = vi.fn();
    render(
      <CodeVerification
        labels={copy.emailCode}
        onSubmit={vi.fn()}
        onResend={onResend}
        resendAvailableAt={now + 3_000}
      />,
    );
    expect(screen.getByRole('button', { name: 'Resend in 0:03' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    act(() => {
      vi.advanceTimersByTime(3_000);
    });
    const resend = screen.getByRole('button', { name: 'Resend code' });
    expect(resend).not.toHaveAttribute('aria-disabled');
    act(() => resend.click());
    expect(onResend).toHaveBeenCalledOnce();
  });
});

describe('TwoFactorSetup', () => {
  it('shows the QR code and copies the key', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(
      <TwoFactorSetup
        labels={copy.twoFactorSetup}
        qrCode={exampleQrCode}
        secret={exampleSecret}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByAltText('QR code to link the authenticator app')).toHaveAttribute(
      'src',
      exampleQrCode,
    );
    expect(screen.getByText(exampleSecret)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Copy key' }));
    expect(writeText).toHaveBeenCalledWith(exampleSecret);
    expect(await screen.findByRole('button', { name: 'Key copied' })).toBeInTheDocument();
  });
});

describe('PasswordRecovery', () => {
  it('verifies with the authenticator code when that is the only method', async () => {
    const onVerify = vi.fn();
    render(
      <PasswordRecovery
        labels={copy.recovery}
        step="verify"
        methods={['authenticator']}
        onSendCode={vi.fn()}
        onVerify={onVerify}
        onReset={vi.fn()}
      />,
    );
    expect(screen.getByRole('progressbar', { name: 'Step 1 of 2' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/^Email/), 'ana@example.com');
    submitLocked('Verify');
    await userEvent.type(screen.getByLabelText(/^Code from the app/), '654321');
    await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(onVerify).toHaveBeenCalledWith({
      email: 'ana@example.com',
      method: 'authenticator',
      code: '654321',
    });
  });

  it('sends the email code and then opens the code input', async () => {
    const onSendCode = vi.fn();
    const props = {
      labels: copy.recovery,
      step: 'verify' as const,
      methods: ['email' as const],
      onSendCode,
      onVerify: vi.fn(),
      onReset: vi.fn(),
    };
    const { rerender } = render(<PasswordRecovery {...props} />);
    await userEvent.type(screen.getByLabelText(/^Email/), 'ana@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }));
    expect(onSendCode).toHaveBeenCalledWith('ana@example.com');
    rerender(<PasswordRecovery {...props} codeSentAt={Date.now()} />);
    expect(screen.getByLabelText(/^Code from the email/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend in/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('saves a new password on step two only when both match', async () => {
    const onReset = vi.fn();
    render(
      <PasswordRecovery
        labels={copy.recovery}
        step="reset"
        onSendCode={vi.fn()}
        onVerify={vi.fn()}
        onReset={onReset}
      />,
    );
    expect(screen.getByRole('progressbar', { name: 'Step 2 of 2' })).toBeInTheDocument();
    submitLocked(copy.recovery.save);
    await userEvent.type(screen.getByLabelText(/^New password/), 'a-long-password');
    await userEvent.type(screen.getByLabelText(/^Repeat the password/), 'a-long-passwore');
    await userEvent.click(screen.getByRole('button', { name: copy.recovery.save }));
    expect(screen.getByText('The passwords do not match.')).toBeInTheDocument();
    expect(onReset).not.toHaveBeenCalled();
    await userEvent.clear(screen.getByLabelText(/^Repeat the password/));
    await userEvent.type(screen.getByLabelText(/^Repeat the password/), 'a-long-password');
    await userEvent.click(screen.getByRole('button', { name: copy.recovery.save }));
    expect(onReset).toHaveBeenCalledWith('a-long-password');
  });
});
