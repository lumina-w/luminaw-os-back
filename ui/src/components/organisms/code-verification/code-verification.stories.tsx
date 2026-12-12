import type { Meta, StoryObj } from '@storybook/react-vite';
import luminaWIcon from '@/assets/brands/lumina-w/icon-192.png';
import { Logo } from '@/components/molecules/logo/logo';
import { authCopy } from '@/components/auth-example';
import { CenteredModes } from '@/components/story-kit';
import { AuthPanel } from '@/components/templates/auth-panel/auth-panel';
import { CodeVerification } from '@/components/organisms/code-verification/code-verification';

type Language = 'en' | 'es';
interface Args {
  language: Language;
}

const meta = {
  title: 'Organisms/CodeVerification',
  args: { language: 'es' },
  argTypes: { language: { control: 'inline-radio', options: ['en', 'es'] } },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<Args>;
export default meta;
type Story = StoryObj<Args>;

const noop = () => undefined;

/** The second step of a sign-in with an authenticator app. */
export const TwoFactor: Story = {
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <CenteredModes>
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
      </CenteredModes>
    );
  },
};

/** Confirming an email after sign-up; resend waits a minute after each code. */
export const Email: Story = {
  render: ({ language }) => {
    const copy = authCopy[language];
    return (
      <CenteredModes>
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
      </CenteredModes>
    );
  },
};
