import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Checkbox } from '@/components/atoms/form/form';
import { authCopy, exampleQrCode, exampleSecret } from '@/components/organisms/auth/auth-example';
import { AuthPanel } from '@/components/organisms/auth/auth-panel';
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
          <AuthPanel title={copy.titles.signIn} description={copy.descriptions.signIn}>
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

/** The outcome of a failed attempt, for products that report it in the form. */
export const SignInError: Story = {
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <Surfaces>
        {() => (
          <AuthPanel title={copy.titles.signIn} description={copy.descriptions.signIn}>
            <SignInForm
              labels={copy.signIn}
              onSubmit={noop}
              defaultEmail="ana@example.com"
              error={
                language === 'es'
                  ? 'El correo o la contraseña no son correctos.'
                  : 'The email or the password is not right.'
              }
              onForgotPassword={noop}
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

/** The second step of a sign-in with an authenticator app. */
export const TwoFactorCode: Story = {
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <Surfaces>
        {() => (
          <AuthPanel title={copy.titles.twoFactor} description={copy.descriptions.twoFactor}>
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
          <AuthPanel title={copy.titles.emailCode} description={copy.descriptions.emailCode}>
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

type Screen = 'sign-in' | 'two-factor' | 'setup' | 'sign-up' | 'email-code' | 'recovery' | 'done';

/**
 * Every flow wired together with fake answers: any password signs in, any six digits verify.
 * Sign in goes to the authenticator code (or to linking the app when "first sign-in" is on),
 * sign up to the email code, and the recovery through its two steps back to sign in.
 */
function Flow({ language }: Args) {
  const copy = authCopy[language];
  const [screen, setScreen] = useState<Screen>('sign-in');
  const [firstSignIn, setFirstSignIn] = useState(false);
  const [pending, setPending] = useState(false);
  const [recoveryStep, setRecoveryStep] = useState<'verify' | 'reset'>('verify');
  const [codeSentAt, setCodeSentAt] = useState<number | null>(null);

  function after(next: () => void) {
    setPending(true);
    setTimeout(() => {
      setPending(false);
      next();
    }, 700);
  }

  const panels: Record<Screen, ReactNode> = {
    'sign-in': (
      <AuthPanel
        title={copy.titles.signIn}
        description={copy.descriptions.signIn}
        footer={
          <Checkbox
            checked={firstSignIn}
            onChange={(event) => setFirstSignIn(event.target.checked)}
          >
            {language === 'es'
              ? 'Simular el primer inicio de sesión (sin app vinculada)'
              : 'Simulate the first sign-in (no app linked yet)'}
          </Checkbox>
        }
      >
        <SignInForm
          labels={copy.signIn}
          pending={pending}
          onSubmit={() => after(() => setScreen(firstSignIn ? 'setup' : 'two-factor'))}
          onForgotPassword={() => {
            setRecoveryStep('verify');
            setCodeSentAt(null);
            setScreen('recovery');
          }}
          onCreateAccount={() => setScreen('sign-up')}
        />
      </AuthPanel>
    ),
    'two-factor': (
      <AuthPanel title={copy.titles.twoFactor} description={copy.descriptions.twoFactor}>
        <CodeVerification
          labels={copy.twoFactor}
          pending={pending}
          onSubmit={() => after(() => setScreen('done'))}
          onAlternative={() => setScreen('sign-in')}
        />
      </AuthPanel>
    ),
    setup: (
      <AuthPanel title={copy.titles.twoFactorSetup} description={copy.descriptions.twoFactorSetup}>
        <TwoFactorSetup
          labels={copy.twoFactorSetup}
          qrCode={exampleQrCode}
          secret={exampleSecret}
          pending={pending}
          onSubmit={() => after(() => setScreen('done'))}
        />
      </AuthPanel>
    ),
    'sign-up': (
      <AuthPanel width="compact" title={copy.titles.signUp} description={copy.descriptions.signUp}>
        <SignUpForm
          labels={copy.signUp}
          terms={copy.terms}
          pending={pending}
          onSubmit={() =>
            after(() => {
              setCodeSentAt(Date.now());
              setScreen('email-code');
            })
          }
          onSignIn={() => setScreen('sign-in')}
        />
      </AuthPanel>
    ),
    'email-code': (
      <AuthPanel title={copy.titles.emailCode} description={copy.descriptions.emailCode}>
        <CodeVerification
          labels={copy.emailCode}
          pending={pending}
          resendAvailableAt={codeSentAt === null ? null : codeSentAt + 60_000}
          onResend={() => setCodeSentAt(Date.now())}
          onSubmit={() => after(() => setScreen('setup'))}
        />
      </AuthPanel>
    ),
    recovery: (
      <AuthPanel
        width="compact"
        title={copy.titles.recovery}
        description={copy.descriptions.recovery}
      >
        <PasswordRecovery
          labels={copy.recovery}
          step={recoveryStep}
          codeSentAt={codeSentAt}
          sending={pending && recoveryStep === 'verify' && codeSentAt === null}
          verifying={pending && recoveryStep === 'verify' && codeSentAt !== null}
          saving={pending && recoveryStep === 'reset'}
          onSendCode={() => after(() => setCodeSentAt(Date.now()))}
          onVerify={() => after(() => setRecoveryStep('reset'))}
          onReset={() => after(() => setScreen('sign-in'))}
          onCancel={() => setScreen('sign-in')}
          onLostAccess={noop}
        />
      </AuthPanel>
    ),
    done: (
      <AuthPanel
        title={language === 'es' ? 'Sesión iniciada' : 'Signed in'}
        description={
          language === 'es'
            ? 'Aquí el producto abre su primera pantalla.'
            : 'The product opens its first screen here.'
        }
      >
        <div className="w-auth-actions">
          <Button
            type="button"
            variant="secondary"
            icon="sign-out"
            onClick={() => setScreen('sign-in')}
          >
            {language === 'es' ? 'Volver a empezar' : 'Start again'}
          </Button>
        </div>
      </AuthPanel>
    ),
  };

  return (
    <div className="grid min-h-dvh place-items-center bg-canvas p-6" data-surface="light">
      {panels[screen]}
    </div>
  );
}

export const CompleteFlow: Story = {
  name: 'Complete flow',
  render: (args) => <Flow {...args} />,
};
