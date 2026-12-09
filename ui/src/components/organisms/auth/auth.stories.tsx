import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import luminaWIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Logo } from '@/components/molecules/logo/logo';
import { authCopy, exampleQrCode, exampleSecret } from '@/components/organisms/auth/auth-example';
import { AuthPanel } from '@/components/templates/auth-panel/auth-panel';
import { CodeVerification } from '@/components/organisms/auth/code-verification';
import { PasswordRecovery } from '@/components/organisms/auth/password-recovery';
import { SignInForm } from '@/components/organisms/auth/sign-in-form';
import { SignUpForm } from '@/components/organisms/auth/sign-up-form';
import { TwoFactorSetup } from '@/components/organisms/auth/two-factor-setup';

type Language = 'en' | 'es';
interface Args {
  language: Language;
}

const meta = {
  title: 'Organisms/Auth',
  args: { language: 'es' },
  argTypes: { language: { control: 'inline-radio', options: ['en', 'es'] } },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<Args>;
export default meta;
type Story = StoryObj<Args>;

const noop = () => undefined;

/** Each screen on a light and a dark surface, centred as a product page would place it. */
function Surfaces({ children }: { children: () => ReactNode }) {
  return (
    <div className="grid">
      {(['light', 'dark'] as const).map((surface) => (
        <section
          key={surface}
          aria-label={`${surface} surface`}
          data-surface={surface}
          className="grid min-h-[40rem] place-items-center bg-canvas p-6"
        >
          {children()}
        </section>
      ))}
    </div>
  );
}

/** Email and password, with the ways to recover the password and to create an account. */
export const SignIn: Story = {
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <Surfaces>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            title={copy.titles.signIn}
            description={copy.descriptions.signIn}
          >
            <SignInForm
              labels={copy.signIn}
              onSubmit={noop}
              onForgotPassword={noop}
              onCreateAccount={noop}
            />
          </AuthPanel>
        )}
      </Surfaces>
    );
  },
};

/** Name, email, password typed twice and the consent checkbox. */
export const SignUp: Story = {
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <Surfaces>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.signUp}
            description={copy.descriptions.signUp}
          >
            <SignUpForm labels={copy.signUp} terms={copy.terms} onSubmit={noop} onSignIn={noop} />
          </AuthPanel>
        )}
      </Surfaces>
    );
  },
};

const allProviders = ['google', 'github', 'linkedin'] as const;

/** Sign in with the optional identity providers: one, two or all three, in equal columns. */
export const SignInWithProviders: Story = {
  name: 'Sign in with providers',
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <Surfaces>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            title={copy.titles.signIn}
            description={copy.descriptions.signIn}
          >
            <SignInForm
              labels={copy.signIn}
              providers={allProviders}
              socialLabels={copy.social}
              onProvider={noop}
              onSubmit={noop}
              onForgotPassword={noop}
              onCreateAccount={noop}
            />
          </AuthPanel>
        )}
      </Surfaces>
    );
  },
};

/** Sign up with the optional identity providers above the form. */
export const SignUpWithProviders: Story = {
  name: 'Sign up with providers',
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <Surfaces>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.signUp}
            description={copy.descriptions.signUp}
          >
            <SignUpForm
              labels={copy.signUp}
              terms={copy.terms}
              providers={allProviders}
              socialLabels={copy.social}
              onProvider={noop}
              onSubmit={noop}
              onSignIn={noop}
            />
          </AuthPanel>
        )}
      </Surfaces>
    );
  },
};

/** The second step of a sign-in with an authenticator app. */
export const TwoFactorCode: Story = {
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <Surfaces>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.twoFactor}
            description={copy.descriptions.twoFactor}
          >
            <CodeVerification labels={copy.twoFactor} onSubmit={noop} onAlternative={noop} />
          </AuthPanel>
        )}
      </Surfaces>
    );
  },
};

/** Linking an authenticator app: QR code, key to type and the first code. */
export const TwoFactorSetupStory: Story = {
  name: 'Two-factor setup',
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <Surfaces>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.twoFactorSetup}
            description={copy.descriptions.twoFactorSetup}
          >
            <TwoFactorSetup
              labels={copy.twoFactorSetup}
              qrCode={exampleQrCode}
              secret={exampleSecret}
              onSubmit={noop}
            />
          </AuthPanel>
        )}
      </Surfaces>
    );
  },
};

/** Confirming an email after sign-up; resend waits a minute after each code. */
export const EmailCode: Story = {
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <Surfaces>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.emailCode}
            description={copy.descriptions.emailCode}
          >
            <CodeVerification
              labels={copy.emailCode}
              onSubmit={noop}
              onResend={noop}
              resendAvailableAt={Date.now() + 42_000}
            />
          </AuthPanel>
        )}
      </Surfaces>
    );
  },
};

/** Step one of the recovery, before a method is chosen. */
export const PasswordRecoveryVerify: Story = {
  name: 'Password recovery: verify',
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <Surfaces>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.recovery}
            description={copy.descriptions.recovery}
          >
            <PasswordRecovery
              labels={copy.recovery}
              step="verify"
              onSendCode={noop}
              onVerify={noop}
              onReset={noop}
              onCancel={noop}
              onLostAccess={noop}
            />
          </AuthPanel>
        )}
      </Surfaces>
    );
  },
};

/** Step two, once the code was verified. */
export const PasswordRecoveryReset: Story = {
  name: 'Password recovery: new password',
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <Surfaces>
        {() => (
          <AuthPanel
            header={<Logo brand="lumina-w" src={luminaWIcon} />}
            width="compact"
            title={copy.titles.recovery}
            description={copy.descriptions.recovery}
          >
            <PasswordRecovery
              labels={copy.recovery}
              step="reset"
              onSendCode={noop}
              onVerify={noop}
              onReset={noop}
              onCancel={noop}
            />
          </AuthPanel>
        )}
      </Surfaces>
    );
  },
};
